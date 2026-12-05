import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect, Option } from "effect"
import { GameProgress } from "../src/services/game-progress.ts"
import { KeyValueStore } from "../src/services/key-value-store.ts"
import { itemMark, levelMark } from "../src/domain/progress.ts"
import { runWithMemoryStore } from "./helpers.ts"

const run = <A, E>(effect: Effect.Effect<A, E, GameProgress | KeyValueStore>) =>
  runWithMemoryStore(effect, GameProgress.layer)

test("finished puzzles are kept per game, once each", () =>
  run(
    Effect.gen(function* () {
      const progress = yield* GameProgress
      assert.deepEqual(yield* progress.done("dot-to-dot"), [])
      yield* progress.mark("dot-to-dot", itemMark("star"))
      yield* progress.mark("dot-to-dot", itemMark("star"))
      yield* progress.mark("dot-to-dot", itemMark("fish"))
      yield* progress.mark("trace-letters", itemMark("A"))
      assert.deepEqual(yield* progress.done("dot-to-dot"), [itemMark("star"), itemMark("fish")])
      assert.deepEqual(yield* progress.done("trace-letters"), [itemMark("A")])
    })
  ))

test("unreadable saved progress starts over empty", () =>
  run(
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      yield* store.set("progress:memory", "not json").pipe(Effect.ignore)
      assert.deepEqual(yield* (yield* GameProgress).done("memory"), [])
    })
  ))

test("progress saved as plain strings reads back as level and item marks, and is written back the same way", () =>
  run(
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      yield* store.set("progress:memory", JSON.stringify(["level-2", "level-5", "other"]))
      const progress = yield* GameProgress
      assert.deepEqual(yield* progress.done("memory"), [levelMark(2), levelMark(5), itemMark("other")])
      yield* progress.mark("memory", levelMark(5))
      yield* progress.mark("memory", levelMark(6))
      assert.deepEqual(
        Option.getOrNull(yield* store.get("progress:memory")),
        JSON.stringify(["level-2", "level-5", "other", "level-6"])
      )
    })
  ))
