import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Celebrate } from "../../commands/celebrate.ts"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { Bubble, PanelButton } from "../../components/game-kit/brain-kit.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import { countIn, isSorted, makeSortRound, sortLevel, sortsInto, toyAt } from "../../engine/color-sort.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, plural, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { BasketArt, ToyArt } from "./components/sort-art.ts"

const Game = "color-sort" as const
const config = AppConfig.colorSort
const ladder = config.ladder

const ColorSortMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedBasket: { basket: Schema.String },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type ColorSortMessage = typeof ColorSortMessage.Type

export const ColorSortEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const ColorSortModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  sorted: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  landed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type ColorSortModel = typeof ColorSortModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ColorSortMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { sorted: 0, mistakes: 0, oops: 0, missed: null, landed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games["color-sort"]

const basketName = (text: Text, id: string): string => {
  const names: Readonly<Record<string, string>> = strings(text).names
  return names[id] ?? id
}

export const ColorSortPageNoDeps = Html.component({
  name: "ColorSortPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorSortModel,
  message: ColorSortMessage,
  events: ColorSortEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.solved && !model.finished
      ? { ...model, ...freshRound, seed: nextSeed(model.seed), bumped: false }
      : { ...model, missed: null, landed: null, bumped: false }
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(ColorSortMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(ColorSortEvents.RequestedBack()),
    ToggledAge: ($) => $.evolve({ ageOpen: !$.model.ageOpen }),
    PickedAge: ($, { band }) => {
      const session = pickAge(band, savedMarks($.queries.progress), ladder)
      return $.evolve({
        ...freshRound,
        ...session,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        ageOpen: false,
        bumped: true
      }).run(markLevel(Game, session.level), ...cueIf($.props.preferences.sound, "pop"))
    },
    PickedBasket: ($, { basket }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeSortRound(level, $.model.seed)
      const sound = $.props.preferences.sound
      if (!sortsInto(round, $.model.sorted, basket)) {
        const step = $.evolve({
          level,
          mistakes: $.model.mistakes + 1,
          oops: $.model.oops + 1,
          missed: basket,
          landed: null
        })
        return step.run(...cueIf(sound, "blip"))
      }
      const sorted = $.model.sorted + 1
      if (!isSorted(round, sorted)) {
        const step = $.evolve({ sorted, missed: null, landed: basket })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        sorted,
        missed: null,
        landed: basket,
        solved: true,
        dealt: level,
        ...played.session,
        round: next,
        finished,
        bumped: up
      })
      const cued = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? cued.run(Celebrate.make({})) : cued.run(WaitBeforeNextRound.make({ round: next }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || !$.model.solved
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const round = makeSortRound(model.dealt ?? level, model.seed)
    const toy = toyAt(round, model.sorted)
    const left = round.toys.length - model.sorted
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: s.intro, preferences: h.props.preferences }
          })
        ),
      LevelMeter(h, { look: "badge", level, label: fill(s.level, { level }), bumped: model.bumped }),
      AgeChip(h, {
        variant: "menu",
        look: "row",
        band: sessionBand(model, saved, ladder),
        open: model.ageOpen,
        label: s.age,
        groupLabel: s.pickAge,
        bandLabel: (band) => fill(s.ageBand, { band }),
        toggle: ColorSortMessage.ToggledAge(),
        pick: (band) => ColorSortMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`table-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[5cqh] size-full py-[2cqh]")
            .children(
              h.div
                .class("grid place-items-center size-[min(36cqh,60cqw)] min-h-20")
                .attrs({ role: "img", "aria-label": s.toy })
                .children(
                  toy === null
                    ? null
                    : h.div
                        .key(`${toy.id}-${model.oops}`)
                        .class(
                          "size-full",
                          model.missed === null ? "motion-safe:animate-bounce" : "motion-safe:animate-swirl"
                        )
                        .children(ToyArt(h, toy.kind, toy.color))
                ),
              h.div
                .class("flex flex-wrap items-end justify-center gap-[clamp(8px,2.5cqw,24px)] w-full")
                .attrs({ role: "group", "aria-label": s.baskets })
                .children(
                  round.baskets.map((basket) => {
                    const count = countIn(round, model.sorted, basket.id)
                    const name = basketName(text, basket.id)
                    return h.button
                      .key(basket.id)
                      .class(
                        "flex flex-col items-center gap-1 w-[clamp(84px,min(21cqw,30cqh),180px)] p-1.5 border-3 border-ink rounded-4xl bg-card shadow-hard-3 transition-transform duration-150 active:scale-95 active:shadow-hard-2 motion-reduce:transition-none disabled:opacity-60",
                        model.missed === basket.id && "motion-safe:animate-swirl bg-blush",
                        model.landed === basket.id && "bg-butter"
                      )
                      .attrs({ type: "button", "aria-label": fill(s.basket, { name, count }) })
                      .disabled(model.solved || model.finished)
                      .on("click", ColorSortMessage.PickedBasket({ basket: basket.id }))
                      .children(
                        BasketArt(h, basket.color, count),
                        h.span
                          .class("font-display text-[clamp(0.85rem,2.4cqw,1.15rem)] leading-tight capitalize")
                          .children(name)
                      )
                  })
                )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.toys.slice(0, 4).map((item) =>
                h.span
                  .key(item.id)
                  .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                  .children(ToyArt(h, item.kind, item.color))
              ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: ColorSortMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: ColorSortMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const tip = round.mode === "hue" ? s.tipHue : sortLevel(level).baskets >= 3 ? s.tipShades : s.tipShade
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, { key: `tip-${round.mode}`, tone: "bg-butter", icon: "sort", children: [tip] })
    const side = [
      bubble,
      left > 0 &&
        h.p
          .key("left")
          .class("m-0 text-center font-display text-[1.2rem] tall:text-[1rem]")
          .children(plural(text, s.left, left)),
      RoundDots(h, {
        look: "checks",
        done: model.round,
        total: config.roundsPerSession,
        label: fill(s.rounds, { done: model.round, total: config.roundsPerSession })
      })
    ]
    return PanelLayout(h, { header, stage, side })
  }
})

export const ColorSortPage = ColorSortPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
