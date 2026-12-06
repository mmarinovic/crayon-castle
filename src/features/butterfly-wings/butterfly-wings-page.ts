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
import { BasicInks } from "../../constants/basic-colors.ts"
import { Preferences } from "../../domain/preferences.ts"
import { isButterflyDone, makeButterfly, paintFits } from "../../engine/butterfly-wings.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { fill, textFor } from "../../i18n/text.ts"
import type { Text } from "../../i18n/text.ts"
import { nextSeed } from "../../engine/random.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { titleFit } from "../../styles/ui.ts"
import { WingAreaIds } from "../../constants/butterfly-wings.ts"
import { ButterflyArt } from "./components/butterfly-art.ts"

const Game = "butterfly-wings" as const
const config = AppConfig.butterflyWings
const ladder = config.ladder

const ButterflyWingsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  TappedArea: { area: Schema.Literals(WingAreaIds) },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
type ButterflyWingsMessage = typeof ButterflyWingsMessage.Type

export const ButterflyWingsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const ButterflyWingsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  picked: Schema.NullOr(Schema.String),
  painted: Schema.Array(Schema.String),
  needCrayon: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
type ButterflyWingsModel = typeof ButterflyWingsModel.Type

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ButterflyWingsMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  painted: [],
  needCrayon: false,
  mistakes: 0,
  oops: 0,
  missed: null,
  solved: false,
  dealt: null
} as const

const strings = (text: Text) => text.strings.games[Game]

export const ButterflyWingsPageNoDeps = Html.component({
  name: "ButterflyWingsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ButterflyWingsModel,
  message: ButterflyWingsMessage,
  events: ButterflyWingsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) =>
    model.solved && !model.finished
      ? { ...model, ...freshRound, seed: nextSeed(model.seed), picked: null, bumped: false }
      : { ...model, missed: null, bumped: false }
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      seed: 0,
      round: 0,
      picked: null,
      finished: false,
      ageOpen: false,
      bumped: false,
      ...freshRound
    }).run(rollSeed(ButterflyWingsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, picked: null, seed }),
    ClickedBack: ($) => $.emit(ButterflyWingsEvents.RequestedBack()),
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
      const step = $.evolve({ picked: color, needCrayon: false, missed: null })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    TappedArea: ($, { area }) => {
      if ($.model.solved || $.model.finished || $.model.painted.includes(area)) {
        return $.model
      }
      if ($.model.picked === null) {
        return $.evolve({ needCrayon: true })
      }
      const saved = savedMarks($.queries.progress)
      const level = sessionLevel($.model, saved, ladder)
      const butterfly = makeButterfly(level, $.model.seed)
      const sound = $.props.preferences.sound
      if (!paintFits(butterfly, area, $.model.picked)) {
        const step = $.evolve({ mistakes: $.model.mistakes + 1, oops: $.model.oops + 1, missed: area })
        return step.run(...cueIf(sound, "blip"))
      }
      const painted = [...$.model.painted, area]
      if (!isButterflyDone(butterfly, painted)) {
        const step = $.evolve({ painted, missed: null, needCrayon: false })
        return step.run(...cueIf(sound, "pop"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const next = $.model.round + 1
      const finished = next >= config.roundsPerSession
      const step = $.evolve({
        painted,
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
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed), picked: null, bumped: false }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), picked: null, round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const s = strings(text)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const butterfly = makeButterfly(model.dealt ?? level, model.seed)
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
        toggle: ButterflyWingsMessage.ToggledAge(),
        pick: (band) => ButterflyWingsMessage.PickedAge({ band })
      })
    ]
    const stage = loading
      ? []
      : [
          h.div
            .key(`meadow-${model.seed}`)
            .class("flex flex-col items-center justify-center gap-[3cqh] size-full py-[2cqh]")
            .children(
              h.div.class("flex-1 min-h-0 w-full grid place-items-center @container-size").children(
                h.div
                  .key("butterfly")
                  .class(
                    "w-[min(100cqw,120cqh)] p-[2cqh] border-3 border-ink rounded-5xl bg-leaf shadow-hard-5",
                    model.solved && "motion-safe:animate-bounce"
                  )
                  .attrs({ role: "group", "aria-label": model.solved ? s.solved : s.butterfly })
                  .children(
                    ButterflyArt(h, {
                      butterfly,
                      painted: model.painted,
                      missed: model.missed,
                      oops: model.oops,
                      tap: model.solved || model.finished ? null : (area) => ButterflyWingsMessage.TappedArea({ area }),
                      label: (area) => s.areas[area]
                    })
                  )
              ),
              CrayonRow(h, {
                label: s.crayons,
                choices: butterfly.crayons.map((color) => ({
                  id: color,
                  ink: BasicInks[color],
                  label: text.strings.crayons[color]
                })),
                picked: model.picked,
                missed: null,
                disabled: model.solved || model.finished,
                pick: (color) => ButterflyWingsMessage.PickedCrayon({ color })
              })
            ),
          model.finished &&
            FinishCard(h, {
              look: "spotlight",
              title: s.finished,
              art: [
                h.span
                  .key("butterfly")
                  .class("block w-44 motion-safe:animate-bounce narrow:w-32")
                  .children(
                    ButterflyArt(h, {
                      butterfly,
                      painted: butterfly.areas,
                      missed: null,
                      oops: 0,
                      tap: null,
                      label: (area) => s.areas[area]
                    })
                  )
              ],
              actions: [
                PanelButton(h, {
                  icon: "play",
                  label: s.again,
                  message: ButterflyWingsMessage.ClickedAgain(),
                  tone: "primary",
                  big: true
                }),
                PanelButton(h, {
                  icon: "grid",
                  label: s.done,
                  message: ButterflyWingsMessage.ClickedBack(),
                  tone: "done",
                  big: true
                })
              ]
            })
        ]
    const bubble = model.solved
      ? Bubble(h, { key: "solved", tone: "bg-mint", icon: "sticker", children: [model.bumped ? s.levelUp : s.solved] })
      : model.missed !== null
        ? Bubble(h, { key: `oops-${model.oops}`, tone: "bg-blush", icon: "eye", children: [s.oops] })
        : model.needCrayon
          ? Bubble(h, { key: "crayon", tone: "bg-baby", icon: "hand", children: [s.pickCrayon] })
          : Bubble(h, { key: "tip", tone: "bg-butter", icon: "butterfly", children: [s.tip] })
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

export const ButterflyWingsPage = ButterflyWingsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
