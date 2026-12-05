import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { levelMark } from "../../src/domain/progress.ts"
import {
  SunbeamSplitEvents,
  SunbeamSplitMessage,
  SunbeamSplitPageNoDeps
} from "../../src/features/sunbeam-split/sunbeam-split-page.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const startTable = Story.make(SunbeamSplitPageNoDeps, { preferences: quietPreferences }).pipe(
  Effect.map((s) => s.loaded("progress", []))
)

type Table = Effect.Success<typeof startTable>

const settleSolve = (s: Table): Table => s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)

const followHints = (s: Table): ReadonlyArray<number> => {
  const taps: Array<number> = []
  while (!s.model.solved) {
    s.send(SunbeamSplitMessage.ClickedHint())
    const hint = s.model.hint
    assert.ok(hint !== null)
    s.send(SunbeamSplitMessage.TappedPiece({ index: hint }))
    taps.push(hint)
  }
  settleSolve(s)
  return taps
}

const hintedRounds = (rounds: number): Effect.Effect<ReadonlyArray<ReadonlyArray<number>>> =>
  Effect.scoped(
    Effect.gen(function* () {
      const s = yield* startTable
      return Array.from({ length: rounds }, (_, round) => {
        if (round > 0) {
          s.send(SunbeamSplitMessage.ClickedNext())
        }
        return followHints(s)
      })
    })
  )

const tapAll = (s: Table, taps: ReadonlyArray<number>): Table => {
  taps.forEach((index) => {
    s.send(SunbeamSplitMessage.TappedPiece({ index }))
  })
  return s
}

test("following the hints solves the board, counts each hint and marks the level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable
      s.send(SunbeamSplitMessage.ClickedHint())
      assert.equal(s.model.hints, 1)
      assert.ok(s.model.hint !== null)
      s.send(SunbeamSplitMessage.TappedPiece({ index: s.model.hint }))
      assert.equal(s.model.hint, null)
      assert.equal(s.model.taps, 1)
      while (!s.model.solved) {
        s.send(SunbeamSplitMessage.ClickedHint())
        s.send(SunbeamSplitMessage.TappedPiece({ index: s.model.hint ?? -1 }))
      }
      assert.deepEqual(s.pending[1]?.command.args, { game: "sunbeam-split", mark: levelMark(1) })
      settleSolve(s)
      assert.equal(s.model.level, 1)
      const solvedTaps = s.model.taps
      s.send(SunbeamSplitMessage.TappedPiece({ index: 0 }))
      assert.equal(s.model.taps, solvedTaps)
    })
  ))

test("two boards solved in the fewest taps climb a level, and the next board is on that level", () =>
  runStory(
    Effect.gen(function* () {
      const [first = [], second = []] = yield* hintedRounds(2)
      const s = yield* startTable
      tapAll(s, first)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.wins, 1)
      settleSolve(s).send(SunbeamSplitMessage.ClickedNext())
      assert.deepEqual(s.model.playing, { level: 1, round: 1 })
      assert.equal(s.model.solved, false)
      tapAll(s, second)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.level, 2)
      settleSolve(s).send(SunbeamSplitMessage.ClickedNext())
      assert.deepEqual(s.model.playing, { level: 2, round: 2 })
    })
  ))

test("restart puts the board back and again replays it with a clean count", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable
      s.send(SunbeamSplitMessage.PickedAge({ band: "7-8" })).send(SunbeamSplitMessage.ClickedHint())
      s.send(SunbeamSplitMessage.TappedPiece({ index: s.model.hint ?? -1 }))
      assert.equal(s.model.solved, false)
      assert.notEqual(s.model.states, null)
      s.send(SunbeamSplitMessage.ClickedRestart())
      assert.equal(s.model.states, null)
      assert.equal(s.model.taps, 1)
      assert.equal(s.model.hints, 1)
      s.send(SunbeamSplitMessage.ClickedAgain())
      assert.equal(s.model.taps, 0)
      assert.equal(s.model.hints, 0)
      assert.deepEqual(s.model.playing, { level: 9, round: 1 })
    })
  ))

test("picking an age moves to that band's level on a new board", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable
      s.send(SunbeamSplitMessage.PickedAge({ band: "7-8" }))
      assert.equal(s.model.band, "7-8")
      assert.equal(s.model.level, 9)
      assert.deepEqual(s.model.playing, { level: 9, round: 1 })
    })
  ))

test("turning the sound off asks the app to change the preferences", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable
      s.send(SunbeamSplitMessage.ToggledSound({ sound: true })).emitted(
        SunbeamSplitEvents.RequestedPreferences({ preferences: { ...quietPreferences, sound: true } })
      )
    })
  ))
