import { Command, Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Duration, Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { GameProgressLayer, markLevel, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { AppConfig } from "../../config.ts"
import { Preferences } from "../../domain/preferences.ts"
import {
  framesOf,
  hintFor,
  isSolved,
  makePuzzle,
  pieceMove,
  placePiece,
  removeFrom
} from "../../engine/color-conveyor.ts"
import type { Placement, Puzzle } from "../../engine/color-conveyor.ts"
import { finishRound, newLevelSession, pickAge, sessionBand, sessionLevel } from "../../engine/level-session.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { PanelLayout } from "../../components/game-kit/panel-layout.ts"
import { FactoryHeader, FactorySide, FactoryStage } from "./components/factory-panel.ts"
import { ColorConveyorMessage, ColorConveyorModel } from "./color-conveyor-message.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { nextSeed } from "../../engine/random.ts"
import type { ProgressMark } from "../../domain/progress.ts"

const Game = "color-conveyor" as const
const config = AppConfig.colorConveyor
const ladder = config.ladder

export const ColorConveyorEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const WaitForStep = Command.make("WaitForStep", {}, () =>
  Effect.sleep(Duration.millis(config.stepDelayMs)).pipe(Effect.as(ColorConveyorMessage.CompletedWaitForStep()))
)

const WaitBeforeNextRound = Command.make(
  "WaitBeforeNextRound",
  { mode: "switch", args: { round: Schema.Number } },
  ({ round }) =>
    Effect.sleep(Duration.millis(config.nextRoundDelayMs)).pipe(
      Effect.as(ColorConveyorMessage.CompletedWaitBeforeNextRound({ round }))
    )
)

const freshRound = {
  placement: {},
  selected: null,
  running: false,
  frame: 0,
  result: "none",
  mistakes: 0,
  fails: 0,
  hint: null,
  fresh: null
} as const

const puzzleOf = (model: ColorConveyorModel, saved: ReadonlyArray<ProgressMark>): Puzzle =>
  makePuzzle(sessionLevel(model, saved, ladder), model.seed)

const changedPlacement = (placement: Placement, fresh: string | null) => ({
  ...freshRound,
  placement,
  fresh
})

export const ColorConveyorPageNoDeps = Html.component({
  name: "ColorConveyorPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorConveyorModel,
  message: ColorConveyorMessage,
  events: ColorConveyorEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, running: false, frame: 0, result: "none" as const, fresh: null, bumped: false })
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
    }).run(rollSeed(ColorConveyorMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) => $.evolve({ ...freshRound, seed }),
    ClickedBack: ($) => $.emit(ColorConveyorEvents.RequestedBack()),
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
    PickedPiece: ($, { piece }) => {
      const saved = savedMarks($.queries.progress)
      const puzzle = puzzleOf($.model, saved)
      if ($.model.running || $.model.result === "solved" || $.model.finished) {
        return $.model
      }
      const move = pieceMove(puzzle, $.model.placement, piece, $.model.selected)
      if (move === null) {
        return $.model
      }
      if (move.kind === "remove") {
        const step = $.evolve({
          ...changedPlacement(removeFrom($.model.placement, move.slot), null),
          level: sessionLevel($.model, saved, ladder),
          mistakes: $.model.mistakes,
          fails: $.model.fails
        })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      }
      const step = $.evolve({
        ...changedPlacement(placePiece($.model.placement, move.slot, piece), move.slot),
        level: sessionLevel($.model, saved, ladder),
        mistakes: $.model.mistakes,
        fails: $.model.fails
      })
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedSlot: ($, { slot }) => {
      if ($.model.running || $.model.result === "solved" || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      if ($.model.placement[slot] !== undefined) {
        const step = $.evolve({
          ...changedPlacement(removeFrom($.model.placement, slot), null),
          selected: slot,
          level: sessionLevel($.model, saved, ladder),
          mistakes: $.model.mistakes,
          fails: $.model.fails
        })
        return step.run(...cueIf($.props.preferences.sound, "blip"))
      }
      const step = $.evolve({ selected: $.model.selected === slot ? null : slot })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedLever: ($) => {
      if ($.model.running || $.model.result === "solved" || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const step = $.evolve({
        level: sessionLevel($.model, saved, ladder),
        running: true,
        frame: 0,
        result: "none",
        hint: null,
        selected: null,
        fresh: null
      }).run(WaitForStep.make({}))
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    CompletedWaitForStep: ($) => {
      if (!$.model.running) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const puzzle = puzzleOf($.model, saved)
      const frames = framesOf(puzzle, $.model.placement)
      const next = $.model.frame + 1
      const sound = $.props.preferences.sound
      if (next < frames.length) {
        const frame = frames[next]
        const step = $.evolve({ frame: next }).run(WaitForStep.make({}))
        const cue = frame === undefined ? null : frame.spot.at === "box" ? "pop" : frame.changed ? "blip" : null
        return step.run(...cueIf(sound, cue))
      }
      if (!isSolved(puzzle, $.model.placement)) {
        const fails = $.model.fails + 1
        const step = $.evolve({ running: false, result: "oops", mistakes: $.model.mistakes + 1, fails })
        return step.run(...cueIf(sound, "blip"))
      }
      const played = finishRound($.model, saved, judgeRound($.model.mistakes, ladder), ladder)
      const up = played.move === "up"
      const round = $.model.round + 1
      const finished = round >= config.roundsPerSession
      const step = $.evolve({
        running: false,
        result: "solved",
        ...played.session,
        round,
        finished,
        bumped: up
      })
      const sounded = step.run(...markLevelUp(Game, played), ...cueIf(sound, finished || up ? "fanfare" : "pop"))
      return finished ? sounded.run(Celebrate.make({})) : sounded.run(WaitBeforeNextRound.make({ round }))
    },
    CompletedWaitBeforeNextRound: ($, { round }) =>
      round !== $.model.round || $.model.finished || $.model.result !== "solved"
        ? $.model
        : $.evolve({ ...freshRound, seed: nextSeed($.model.seed) }),
    ClickedHint: ($) => {
      if ($.model.running || $.model.result === "solved" || $.model.finished) {
        return $.model
      }
      const saved = savedMarks($.queries.progress)
      const hint = hintFor(puzzleOf($.model, saved), $.model.placement)
      const step = $.evolve({
        level: sessionLevel($.model, saved, ladder),
        hint,
        selected: hint?.slot ?? null,
        mistakes: $.model.mistakes + 1
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedClear: ($) =>
      $.model.running || $.model.result === "solved" || $.model.finished
        ? $.model
        : $.evolve({ ...changedPlacement({}, null), mistakes: $.model.mistakes, fails: $.model.fails }),
    ClickedAgain: ($) =>
      $.evolve({ ...freshRound, seed: nextSeed($.model.seed), round: 0, finished: false, bumped: false })
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const loading = model.level === null && !AsyncResult.isSuccess(h.queries.progress)
    const level = sessionLevel(model, saved, ladder)
    const puzzle = makePuzzle(level, model.seed)
    return PanelLayout(h, {
      header: FactoryHeader(h, model, level, sessionBand(model, saved, ladder), text, h.props.preferences),
      stage: loading ? [] : FactoryStage(h, model, puzzle, text),
      side: FactorySide(h, model, puzzle, level, text)
    })
  }
})

export const ColorConveyorPage = ColorConveyorPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
