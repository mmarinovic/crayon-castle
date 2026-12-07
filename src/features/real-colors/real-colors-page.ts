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
import { CrayonRow } from "../../components/game-kit/crayon-row.ts"
import { LevelMeter } from "../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../components/game-kit/finish-card.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { AppConfig } from "../../config.ts"
import { BasicInks, Unpainted } from "../../constants/basic-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isRealColor, makeRealRound, thingAt } from "../../engine/real-colors.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { RealThingColors } from "../../constants/real-colors.ts"
import { ThingArt } from "./components/thing-art.ts"

const Game = "real-colors" as const
const config = AppConfig.realColors
const ladder = config.ladder

const RealColorsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type RealColorsMessage = typeof RealColorsMessage.Type

export const RealColorsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const RealColorsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type RealColorsModel = typeof RealColorsModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(RealColorsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = { mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

const strings = (text: Text) => text.strings.games[Game]

const shownRound = (model: RealColorsModel): number => (model.solved ? model.round - 1 : model.round)

export const RealColorsPageNoDeps = Html.component({
  name: "RealColorsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: RealColorsModel,
  message: RealColorsMessage,
  events: RealColorsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.solved && !model.finished
      ? { ...model, ...freshRound, bumped: false }
      : { ...model, missed: null, bumped: false }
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
    }).run(rollSeed(RealColorsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(RealColorsEvents.RequestedBack()),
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
    PickedCrayon: ($, { color }) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const round = makeRealRound(level, $.model.seed, $.model.round)
      const sound = $.props.preferences.sound
      if (!isRealColor(round, color)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: color })
        return step.run(...cueIf(sound, "blip"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        missed: null,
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
        : $.evolve({ ...freshRound, bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const index = shownRound(model)
    const round = makeRealRound(model.dealt ?? level, model.seed, index)
    const thing = s.things[round.thing]
    const header = [
      h.div
        .key("title")
        .class(titleFit)
        .children(
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: model.solved ? thing.fact : thing.ask, preferences: h.props.preferences }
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
        toggle: RealColorsMessage.ToggledAge(),
        pick: (band) => RealColorsMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`table-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key(`thing-${index}`)
                  .class(
                    "grid place-items-center size-[min(92cqh,100cqw)] min-h-24 p-[3cqh] border-3 border-ink rounded-5xl bg-card shadow-hard-5",
                    model.solved ? "motion-safe:animate-bounce" : "motion-safe:animate-swirl"
                  )
                  .attrs({ role: "img", "aria-label": model.solved ? thing.fact : thing.name })
                  .children(
                    h.div
                      .key(`art-${model.oops}`)
                      .class("size-full", model.missed !== null && "motion-safe:animate-swirl")
                      .children(ThingArt(h, round.thing, model.solved ? BasicInks[round.color] : Unpainted))
                  )
              ),
              h.p
                .key("name")
                .class("m-0 font-display text-[clamp(1.3rem,4cqh,2rem)] leading-none")
                .children(thing.name),
              CrayonRow(h, {
                label: s.crayons,
                choices: round.crayons.map((color) => ({
                  id: color,
                  ink: BasicInks[color],
                  label: text.strings.crayons[color]
                })),
                picked: model.solved ? round.color : null,
                missed: model.missed,
                disabled: model.solved || model.finished,
                pick: (color) => RealColorsMessage.PickedCrayon({ color })
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [0, 1, 2].map((offset) => {
                const shown = thingAt(model.seed, offset)
                return h.span
                  .key(shown)
                  .class("block size-16 motion-safe:animate-bounce narrow:size-12")
                  .children(ThingArt(h, shown, BasicInks[RealThingColors[shown]]))
              }),
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: RealColorsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: RealColorsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, {
          key: `solved-${index}`,
          tone: "bg-mint",
          icon: "sticker",
          children: [model.bumped ? `${thing.fact} ${s.levelUp}` : thing.fact]
        })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : Bubble(h, { key: `ask-${index}`, tone: "bg-butter", icon: "apple", children: [thing.ask] })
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

export const RealColorsPage = RealColorsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
