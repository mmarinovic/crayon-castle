import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { GameProgressLayer, markLevel } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { GameHeader } from "../../components/game-header.ts"
import { AppConfig } from "../../config.ts"
import { TintDecor } from "../../constants/tint-scale.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  addUnit,
  EmptyRecipe,
  hintAfterDrop,
  isFull,
  jarColor,
  needsPourOut,
  nextTintStep,
  tintPuzzle,
  tintStatus,
  unitsOf,
  vesselOf
} from "../../engine/tint-scale.ts"
import type { TintPuzzle } from "../../engine/tint-scale.ts"
import {
  finishRound,
  newLevelSession,
  pickAge,
  sessionBand,
  sessionLevel,
  startSession
} from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { TintScaleTones } from "../../services/tint-scale-tones.ts"
import { PlayRail, RailButton, RailDivider, RailLayout, stageArea } from "../../components/game-kit/rail-layout.ts"
import { AgeChip } from "../../components/game-kit/age-chip.ts"
import { HeadRow } from "../../components/game-kit/head-row.ts"
import { Lab } from "./components/tint-lab.ts"
import { TintScaleMessage, TintScaleModel } from "./tint-scale-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { SoundRailButton, requestSound } from "../../components/game-kit/sound-toggle.ts"

const Game = "tint-scale" as const
const config = AppConfig.tintScale
const ladder = config.ladder

export const TintScaleEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

class PlayPlop extends Command.Service<PlayPlop>()("tintScale/PlayPlop", {
  args: { height: Schema.Number }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const tones = yield* TintScaleTones
      return ({ height }) => tones.plop(height)
    })
  )
}

class PlayChord extends Command.Service<PlayChord>()("tintScale/PlayChord", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const tones = yield* TintScaleTones
      return () => tones.chord
    })
  )
}

const WaitBeforeNextJar = Command.make(
  "WaitBeforeNextJar",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(TintScaleMessage.CompletedWaitBeforeNextJar({ round }))
    )
)

const puzzleOf = (level: number, seed: number): TintPuzzle => tintPuzzle(level, seededRandom(seed))

const freshJar = {
  added: EmptyRecipe,
  mistakes: 0,
  hints: 0,
  hint: null,
  solved: false,
  lastDrop: null,
  climbed: false
} as const

export const TintScalePageNoDeps = Html.component({
  name: "TintScalePage",
  props: Schema.Struct({ preferences: Preferences }),
  model: TintScaleModel,
  message: TintScaleMessage,
  events: TintScaleEvents,
  queries: {
    progress: { query: ListGameProgress, args: () => ({ game: Game }) }
  },
  restore: (model) => ({ ...model, solved: false, added: EmptyRecipe, lastDrop: null, climbed: false })
}).make({
  init: ($) =>
    $.set({
      ...newLevelSession,
      upcoming: null,
      seed: 0,
      round: 0,
      finished: false,
      plops: 0,
      wobble: 0,
      matched: [],
      ...freshJar
    }).run(rollSeed(TintScaleMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshJar, seed }),
    ClickedBack: ($) => $.emit(TintScaleEvents.RequestedBack()),
    AddedDrop: ($, { ingredient }) => {
      const saved = savedMarks($.queries.progress)
      const started = startSession($.model, saved, ladder)
      const puzzle = puzzleOf(started.level, $.model.seed)
      if ($.model.solved || $.model.finished || isFull(puzzle, $.model.added)) {
        return $.model
      }
      const added = addUnit($.model.added, ingredient)
      const status = tintStatus(puzzle, added)
      const height = unitsOf(vesselOf(puzzle, added)) / puzzle.capacity
      const sound = $.props.preferences.sound
      const step = $.evolve({
        ...started,
        added,
        plops: (plops) => plops + 1,
        lastDrop: ingredient,
        hint: hintAfterDrop(status, isFull(puzzle, added)),
        wobble: (wobble) => (status === "spoiled" ? wobble + 1 : wobble)
      })
      const plopped = sound ? step.run(PlayPlop.make({ height })) : step
      if (status !== "solved") {
        return plopped
      }
      const played = finishRound(started, saved, judgeRound($.model.mistakes + $.model.hints, ladder), ladder)
      const color = jarColor(puzzle.target) ?? TintDecor.water
      const solved = plopped
        .evolve({
          solved: true,
          wins: played.session.wins,
          struggles: played.session.struggles,
          upcoming: played.session.level,
          climbed: played.move === "up",
          matched: (matched) => [...matched, color]
        })
        .run(markLevel(Game, played.session.level), WaitBeforeNextJar.make({ round: $.model.round }))
      return sound ? solved.run(PlayChord.make({})) : solved
    },
    CompletedWaitBeforeNextJar: ($, { round: waited }) => {
      if (waited !== $.model.round || !$.model.solved) {
        return $.model
      }
      const round = $.model.round + 1
      if (round >= config.rounds) {
        const step = $.evolve({ finished: true, round }).run(Celebrate.make({}))
        return step.run(...cueIf($.props.preferences.sound, "fanfare"))
      }
      return $.evolve({
        ...freshJar,
        round,
        level: $.model.upcoming ?? $.model.level,
        seed: nextSeed($.model.seed)
      })
    },
    ClickedPourOut: ($) => {
      if ($.model.solved || unitsOf($.model.added) === 0) {
        return $.model
      }
      const step = $.evolve({
        ...startSession($.model, savedMarks($.queries.progress), ladder),
        added: EmptyRecipe,
        mistakes: (mistakes) => mistakes + 1,
        hint: null,
        lastDrop: null
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedHint: ($) => {
      if ($.model.solved || $.model.finished) {
        return $.model
      }
      const started = startSession($.model, savedMarks($.queries.progress), ladder)
      const step = $.evolve({
        ...started,
        hints: (hints) => hints + 1,
        hint: nextTintStep(puzzleOf(started.level, $.model.seed), $.model.added)
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    PickedAge: ($, { band }) => {
      const step = $.evolve({
        ...freshJar,
        ...pickAge(band, savedMarks($.queries.progress), ladder),
        upcoming: null,
        seed: nextSeed($.model.seed)
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedAgain: ($) => {
      const step = $.evolve({
        ...freshJar,
        level: $.model.upcoming ?? $.model.level,
        seed: nextSeed($.model.seed),
        round: 0,
        finished: false,
        matched: []
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ToggledSound: requestSound(TintScaleEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const strings = text.strings.games[Game]
    const saved = savedMarks(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const puzzle = puzzleOf(level, model.seed)
    const status = tintStatus(puzzle, model.added)
    const sound = h.props.preferences.sound
    const stuck = needsPourOut(status, isFull(puzzle, model.added))
    return RailLayout(h).children(
      HeadRow(h, {
        children: [
          GameHeader(h, {
            text,
            title: text.strings.apps[Game].name,
            speak: { text: text.strings.games[Game].intro, preferences: h.props.preferences }
          }),
          AgeChip(h, {
            variant: "cycle",
            look: "butter",
            title: true,
            band: sessionBand(model, saved, ladder),
            label: strings.age,
            pick: (band) => TintScaleMessage.PickedAge({ band })
          })
        ]
      }),
      h.div.class(stageArea, "flex flex-col").children(Lab(h, model, puzzle, level, text)),
      PlayRail(h).children(
        RailButton(h, {
          icon: "bulb",
          label: strings.hint,
          message: TintScaleMessage.ClickedHint(),
          disabled: model.solved || model.finished
        }),
        RailButton(h, {
          icon: "trash",
          label: strings.pourOut,
          message: TintScaleMessage.ClickedPourOut(),
          disabled: model.solved || unitsOf(model.added) === 0,
          glow: stuck || model.hint === "empty"
        }),
        RailDivider(h),
        SoundRailButton(h, { sound, text, toggled: TintScaleMessage.ToggledSound })
      )
    )
  }
})

export const TintScalePage = TintScalePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(PlayCue.layer, GameProgressLayer, PlayPlop.layer, PlayChord.layer).pipe(
      Layer.provide(TintScaleTones.layer)
    )
  )
)
