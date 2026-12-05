import { Component, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Layer, Schema } from "effect"
import { GameProgressLayer, MarkGameProgress, markLevelUp } from "../../commands/mark-game-progress.ts"
import { PlayCue, cueIf } from "../../commands/play-cue.ts"
import { Celebrate } from "../../commands/celebrate.ts"
import { rollSeed } from "../../commands/roll-seed.ts"
import { requestSound } from "../../components/game-kit/sound-toggle.ts"
import { StepsLevels } from "../../constants/color-steps.ts"
import { Preferences } from "../../domain/preferences.ts"
import { doneItems, itemMark } from "../../domain/progress.ts"
import type { ProgressMark } from "../../domain/progress.ts"
import { findHint, isPlaced, isSolved, nextBoardIndex, shuffleTiles, swapTiles } from "../../engine/color-steps.ts"
import { finishRound, newLevelSession, sessionLevel } from "../../engine/level-session.ts"
import { nextSeed, seededRandom } from "../../engine/random.ts"
import { judgeRound } from "../../engine/staircase.ts"
import { textFor } from "../../i18n/text.ts"
import { ListGameProgress, savedMarks } from "../../queries/list-game-progress.ts"
import { ColorStepsMessage, ColorStepsModel, Game, ladder, puzzleOf } from "./color-steps-message.ts"
import { Picker } from "./components/steps-picker.ts"
import { Playing } from "./components/steps-playing.ts"

export const ColorStepsEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})

const suggestedIndex = (saved: ReadonlyArray<ProgressMark>): number => sessionLevel(newLevelSession, saved, ladder) - 1

const startLevel = (index: number, seed: number) => {
  const puzzle = puzzleOf(index)
  return {
    index,
    seed,
    order: puzzle === null ? [] : shuffleTiles(puzzle.colors, puzzle.locked, seededRandom(seed)),
    selected: null,
    held: null,
    drag: null,
    over: null,
    hint: null,
    moved: [],
    nudged: null,
    hints: 0,
    upcoming: null
  }
}

const idle = { held: null, drag: null, over: null } as const

export const ColorStepsPageNoDeps = Html.component({
  name: "ColorStepsPage",
  props: Schema.Struct({ preferences: Preferences }),
  model: ColorStepsModel,
  message: ColorStepsMessage,
  events: ColorStepsEvents,
  queries: { progress: { query: ListGameProgress, args: () => ({ game: Game }) } },
  restore: (model) => ({ ...model, ...idle, nudged: null })
}).make({
  init: ($) =>
    $.set({
      index: null,
      seed: 0,
      order: [],
      selected: null,
      ...idle,
      hint: null,
      moved: [],
      nudged: null,
      nudges: 0,
      solved: [],
      hints: 0,
      ...newLevelSession,
      upcoming: null
    }).run(rollSeed(ColorStepsMessage.CompletedRollSeed)),
  update: {
    CompletedRollSeed: ($, { seed }) =>
      $.model.index === null ? $.evolve({ seed }) : $.evolve(startLevel($.model.index, seed)),
    PickedLevel: ($, { index }) => {
      const step = $.evolve(startLevel(index, nextSeed($.model.seed)))
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    PressedTile: ($, { position }) => {
      const puzzle = puzzleOf($.model.index)
      if (puzzle === null || isSolved($.model.order, puzzle.colors)) {
        return $.model
      }
      if (puzzle.locked.includes(position)) {
        return $.evolve({ ...idle, nudged: position, nudges: (nudges) => nudges + 1 })
      }
      return $.evolve({ held: position, drag: null, over: null, nudged: null })
    },
    DraggedTile: ($, { x, y, over }) => ($.model.held === null ? $.model : $.evolve({ drag: { x, y }, over })),
    ReleasedTile: ($, { over, moved }) => {
      const puzzle = puzzleOf($.model.index)
      const held = $.model.held
      if (puzzle === null || held === null) {
        return $.evolve(idle)
      }
      const sound = $.props.preferences.sound
      const swap = (first: number, second: number) => {
        const order = swapTiles($.model.order, first, second, puzzle.locked)
        if (order === $.model.order) {
          return $.evolve({ ...idle, selected: null })
        }
        const solved = isSolved(order, puzzle.colors)
        const landed = isPlaced(order, puzzle.colors, first) || isPlaced(order, puzzle.colors, second)
        const id = puzzle.level.id
        const index = $.model.index ?? 0
        const played = solved
          ? finishRound(
              { ...$.model, level: index + 1 },
              savedMarks($.queries.progress),
              judgeRound($.model.hints, ladder),
              ladder
            )
          : null
        const step = $.evolve({
          ...idle,
          order,
          selected: null,
          hint: null,
          moved: [first, second],
          solved: (list) => (solved && !list.includes(id) ? [...list, id] : list),
          ...played?.session,
          upcoming:
            played === null
              ? $.model.upcoming
              : nextBoardIndex(played.move === "stay", played.session.level, index, StepsLevels.length)
        }).viewTransition(["swap"])
        const sounded = step.run(...cueIf(sound, solved ? "fanfare" : landed ? "pop" : "blip"))
        return played === null
          ? sounded
          : sounded
              .run(Celebrate.make({}))
              .run(MarkGameProgress.make({ game: Game, mark: itemMark(id) }), ...markLevelUp(Game, played))
      }
      if (moved) {
        return over === null || over === held ? $.evolve(idle) : swap(held, over)
      }
      const selected = $.model.selected
      if (selected === null) {
        const step = $.evolve({ ...idle, selected: held })
        return step.run(...cueIf(sound, "blip"))
      }
      return selected === held ? $.evolve({ ...idle, selected: null }) : swap(selected, held)
    },
    ClickedHint: ($) => {
      const puzzle = puzzleOf($.model.index)
      if (puzzle === null) {
        return $.model
      }
      const step = $.evolve({
        hint: findHint($.model.order, puzzle.colors),
        selected: null,
        hints: (hints) => hints + 1
      })
      return step.run(...cueIf($.props.preferences.sound, "blip"))
    },
    ClickedShuffle: ($) => {
      const step = $.evolve(startLevel($.model.index ?? 0, nextSeed($.model.seed)))
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedNext: ($) => {
      const step = $.evolve(
        startLevel($.model.upcoming ?? (($.model.index ?? -1) + 1) % StepsLevels.length, nextSeed($.model.seed))
      )
      return step.run(...cueIf($.props.preferences.sound, "pop"))
    },
    ClickedAllLevels: ($) => $.evolve({ index: null, ...idle, selected: null, hint: null }),
    ToggledSound: requestSound(ColorStepsEvents.RequestedPreferences)
  },
  view: (h, model) => {
    const text = textFor(h.props.preferences.language)
    const saved = savedMarks(h.queries.progress)
    const puzzle = puzzleOf(model.index)
    return puzzle === null || model.order.length !== puzzle.colors.length
      ? Picker(h, [...doneItems(saved), ...model.solved], suggestedIndex(saved), text, h.props.preferences)
      : Playing(h, model, puzzle, h.props.preferences.sound, text, h.props.preferences)
  }
})

export const ColorStepsPage = ColorStepsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(PlayCue.layer, GameProgressLayer))
)
