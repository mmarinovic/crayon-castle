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
import { KidShapeArt } from "../../components/game-kit/kid-shape.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { BasicInks } from "../../constants/basic-colors.ts"
import { OddSizes } from "../../constants/odd-one-out.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isOdd, makeOddRound } from "../../engine/odd-one-out.ts"
import type { OddItem } from "../../engine/odd-one-out.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"

const itemWidth = (count: number): string =>
  `clamp(72px, max(min(calc(80cqw / ${count}), 62cqh), min(calc(80cqw / ${Math.ceil(count / 2)}), 36cqh)), 420px)`

const Game = "odd-one-out" as const
const config = AppConfig.oddOneOut
const ladder = config.ladder

export const OddOneOutMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedItem: { index: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type OddOneOutMessage = typeof OddOneOutMessage.Type

export const OddOneOutEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const OddOneOutModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  dealt: Schema.NullOr(Schema.Number),
  round: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type OddOneOutModel = typeof OddOneOutModel.Type

export const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(OddOneOutMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

const ItemArt = <M>(h: Html.H<M>, item: OddItem) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      KidShapeArt(h, {
        shape: item.shape,
        fill: BasicInks[item.color],
        x: 50,
        y: 50,
        size: OddSizes[item.size],
        line: 5
      })
    )

export const OddOneOutPageNoDeps = Html.component({
  name: "OddOneOutPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: OddOneOutModel,
  message: OddOneOutMessage,
  events: OddOneOutEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, missed: null, bumped: false })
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
    }).run(rollSeed(OddOneOutMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(OddOneOutEvents.RequestedBack()),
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
    TappedItem: ($, { index }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeOddRound(level, $.model.seed)
      const sound = $.props.preferences.sound
      if (!isOdd(round, index)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: index })
        return step.run(...cueIf(sound, "blip"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        missed: null,
        solved: true,
        ...played.session,
        dealt: level,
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
    const round = makeOddRound(model.dealt ?? level, model.seed)
    const describe = (item: OddItem): string =>
      fill(s.item, { size: s.sizes[item.size], color: s.colorNames[item.color], shape: s.shapes[item.shape] })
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
        toggle: OddOneOutMessage.ToggledAge(),
        pick: (band) => OddOneOutMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`row-${model.seed}`)
            .class(
              "flex flex-wrap items-center justify-center content-center gap-[clamp(8px,2.5cqw,24px)] size-full p-[2cqh]"
            )
            .attrs({ role: "group", "aria-label": s.row })
            .children(
              round.items.map((item, index) =>
                h.button
                  .key(`${index}-${model.missed === index ? model.oops : 0}`)
                  .class(
                    "grid place-items-center aspect-square p-2 border-3 border-ink rounded-4xl bg-card shadow-hard-3 transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
                    model.missed === index && "motion-safe:animate-swirl bg-blush",
                    model.solved && index === round.odd && "bg-butter motion-safe:animate-bounce",
                    model.solved && index !== round.odd && "opacity-60"
                  )
                  .style({ width: itemWidth(round.items.length) })
                  .attrs({ type: "button", "aria-label": describe(item) })
                  .disabled(model.solved || model.finished)
                  .on("click", OddOneOutMessage.TappedItem({ index }))
                  .children(ItemArt(h, item))
              )
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: round.items
                .slice(0, 3)
                .map((item, index) =>
                  h.span
                    .key(String(index))
                    .class("block size-14 motion-safe:animate-bounce narrow:size-11")
                    .children(ItemArt(h, item))
                ),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: OddOneOutMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: OddOneOutMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, {
          key: "solved",
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${s.why[round.trait]} ${s.levelUp}` : s.why[round.trait]]
        })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, { key: "tip", tone: "bg-butter", icon: "oddOne", children: [s.tip] })
    const side = [
      bubble,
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

export const OddOneOutPage = OddOneOutPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
