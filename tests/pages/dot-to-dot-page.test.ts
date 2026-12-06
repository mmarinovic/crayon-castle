import assert from "node:assert/strict"
import { test } from "bun:test"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { AppConfig } from "../../src/config.ts"
import { DotPuzzles } from "../../src/constants/dot-to-dot.ts"
import { puzzleDots } from "../../src/engine/dot-to-dot.ts"
import { DotToDotPageNoDeps, WaitBeforeHint } from "../../src/features/dot-to-dot/dot-to-dot-page.ts"
import { DotToDotMessage } from "../../src/features/dot-to-dot/dot-to-dot-message.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const config = AppConfig.dotToDot
const puzzle = DotPuzzles[0]

const start = () =>
  Story.make(DotToDotPageNoDeps, { preferences: quietPreferences }).pipe(Effect.map((s) => s.loaded("progress", [])))

const dots = (easy: boolean) => (puzzle === undefined ? [] : puzzleDots(puzzle.dots, easy, config.easyDots))

test("in the harder mode the next dot lights up only after a wait", () =>
  runStory(
    Effect.gen(function* () {
      assert.ok(puzzle !== undefined)
      const s = yield* start()
      s.send(DotToDotMessage.PickedPuzzle({ id: puzzle.id }))
      assert.equal(s.model.hinted, false)
      assert.deepEqual(s.pending[0]?.command.args, { connected: 0, delayMs: config.hintDelayMs })
      s.resolve(WaitBeforeHint, DotToDotMessage.CompletedWaitBeforeHint({ connected: 0 }))
      assert.equal(s.model.hinted, true)
      const first = dots(false)[0]
      assert.ok(first !== undefined)
      s.send(DotToDotMessage.PressedBoard(first))
      assert.equal(s.model.connected, 1)
      assert.equal(s.model.hinted, false)
      assert.deepEqual(s.pending[0]?.command.args, { connected: 1, delayMs: config.hintDelayMs })
      s.resolve(WaitBeforeHint, DotToDotMessage.CompletedWaitBeforeHint({ connected: 0 }))
      assert.equal(s.model.hinted, false)
    })
  ))

test("a wrong tap brings the hint sooner", () =>
  runStory(
    Effect.gen(function* () {
      assert.ok(puzzle !== undefined)
      const s = yield* start()
      s.send(DotToDotMessage.PickedPuzzle({ id: puzzle.id }))
      const later = dots(false)[3]
      assert.ok(later !== undefined)
      s.send(DotToDotMessage.PressedBoard(later))
      assert.equal(s.model.wrong, 3)
      assert.deepEqual(s.pending.at(-1)?.command.args, { connected: 0, delayMs: config.hintAfterWrongMs })
      s.resolve(WaitBeforeHint, DotToDotMessage.CompletedWaitBeforeHint({ connected: 0 }))
      assert.equal(s.model.hinted, true)
    })
  ))

test("easy mode shows the next dot at once and starts no timer", () =>
  runStory(
    Effect.gen(function* () {
      assert.ok(puzzle !== undefined)
      const s = yield* start()
      s.send(DotToDotMessage.ToggledEasy({ easy: true }))
      s.send(DotToDotMessage.PickedPuzzle({ id: puzzle.id }))
      assert.equal(s.pending.length, 0)
      const first = dots(true)[0]
      assert.ok(first !== undefined)
      s.send(DotToDotMessage.PressedBoard(first))
      assert.equal(s.model.connected, 1)
      assert.equal(s.pending.length, 0)
    })
  ))
