import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { isListenDone, judgeTap, listenLevel, makeListenRound, paintedColor } from "../src/engine/listen-and-color.ts"

const levels = AppConfig.listenAndColor.levels.length

test("each round asks for different parts in different colors, with every color on the table", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeListenRound(level, seed)
      const spec = listenLevel(level)
      assert.equal(round.steps.length, spec.steps)
      assert.equal(new Set(round.steps.map((step) => step.part)).size, spec.steps)
      assert.equal(new Set(round.steps.map((step) => step.color)).size, spec.steps)
      assert.equal(round.crayons.length, Math.max(spec.crayons, spec.steps))
      assert.ok(round.steps.every((step) => round.crayons.includes(step.color)))
    }
  }
})

test("a tap fits only the asked part with the asked color", () => {
  const round = makeListenRound(4, 21)
  const first = round.steps[0]
  const second = round.steps[1]
  assert.ok(first !== undefined && second !== undefined)
  assert.equal(judgeTap(round, 0, first.part, first.color), "fits")
  assert.equal(judgeTap(round, 0, second.part, first.color), "wrongPart")
  assert.equal(judgeTap(round, 0, first.part, second.color), "wrongColor")
  assert.equal(paintedColor(round, 0, first.part), null)
  assert.equal(paintedColor(round, 1, first.part), first.color)
  assert.equal(isListenDone(round, round.steps.length), true)
  assert.deepEqual(makeListenRound(4, 21), round)
})
