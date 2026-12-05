import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { LoomLevels, LoomPoolColors } from "../../src/constants/loom-weaver.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { generateLoomRound } from "../../src/engine/loom-weaver.ts"
import { seededRandom } from "../../src/engine/random.ts"
import { LoomWeaverEvents, LoomWeaverMessage } from "../../src/features/loom-weaver/loom-weaver-message.ts"
import { LoomWeaverPageNoDeps } from "../../src/features/loom-weaver/loom-weaver-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.loomWeaver

const startLoom = (seed: number) =>
  Story.make(LoomWeaverPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Loom = Effect.Success<ReturnType<typeof startLoom>>

const roundOf = (s: Loom) =>
  generateLoomRound(LoomLevels[(s.model.level ?? 1) - 1] ?? LoomLevels[0], LoomPoolColors, seededRandom(s.model.seed))

const weaveRow = (s: Loom): Loom => {
  const round = roundOf(s)
  while (s.model.active !== null && !s.model.woven) {
    s.send(LoomWeaverMessage.PickedThread({ color: round.answer[s.model.active] ?? "" }))
  }
  return s
}

const weaveAll = (s: Loom): Loom => {
  weaveRow(s).resolve(MarkGameProgress, Component.noop)
  return s.model.nextLevel === s.model.level ? s : s.resolve(MarkGameProgress, Component.noop)
}

test("the rolled seed sets the first row once progress loads", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startLoom(7)
      assert.equal(s.model.seed, 7)
      assert.equal(s.model.level, 1)
      assert.equal(s.model.roundIndex, 0)
      assert.deepEqual(
        s.model.placed,
        roundOf(s).answer.map(() => null)
      )
      assert.notEqual(s.model.active, null)
    })
  ))

test("a clean tapestry climbs levels, weaves a new row each round and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startLoom(7)
      const seeds = new Set([s.model.seed])
      for (let round = 1; round <= config.roundsPerTapestry; round++) {
        weaveAll(s)
        assert.equal(s.model.woven, true)
        assert.equal(s.model.tapestry.length, round)
        s.send(LoomWeaverMessage.ClickedNext())
        seeds.add(s.model.seed)
      }
      assert.equal(seeds.size, config.roundsPerTapestry)
      assert.equal(s.model.finished, true)
      assert.equal(s.model.level, 3)
      s.resolve(Celebrate, Component.noop)
      s.send(LoomWeaverMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      assert.equal(s.model.roundIndex, 0)
      assert.deepEqual(s.model.tapestry, [])
      assert.ok(!seeds.has(s.model.seed))
      s.send(LoomWeaverMessage.ClickedDone()).emitted(LoomWeaverEvents.RequestedBack())
    })
  ))

test("a wrong thread is a mistake that leaves the slot open", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startLoom(11)
      const round = roundOf(s)
      const slot = s.model.active
      assert.ok(slot !== null)
      const wrong = round.palette.find((color) => color !== round.answer[slot])
      assert.ok(wrong !== undefined)
      s.send(LoomWeaverMessage.PickedThread({ color: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.nope, wrong)
      assert.equal(s.model.active, slot)
      assert.equal(s.model.placed[slot], null)
      weaveAll(s)
      s.send(LoomWeaverMessage.ClickedNext())
      assert.equal(s.model.level, 1)
      assert.equal(s.model.mistakes, 0)
    })
  ))

test("picking an age starts a fresh tapestry at that band's level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startLoom(7)
      weaveAll(s)
      s.send(LoomWeaverMessage.PickedAge({ band: "7-8" }))
      assert.equal(s.model.band, "7-8")
      assert.equal(s.model.level, 7)
      assert.equal(s.model.woven, false)
      assert.deepEqual(s.model.tapestry, [])
      assert.notEqual(s.model.seed, 7)
      weaveRow(s)
      assert.deepEqual(s.pending[0]?.command.args, { game: "loom-weaver", mark: levelMark(7) })
      s.resolve(MarkGameProgress, Component.noop)
    })
  ))
