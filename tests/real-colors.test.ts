import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { RealThingIds } from "../src/constants/real-colors.ts"
import { isRealColor, makeRealRound, realLevel, thingAt } from "../src/engine/real-colors.ts"

const levels = AppConfig.realColors.levels.length

test("every round offers its real color among the right number of different crayons", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeRealRound(level, seed, seed % 6)
      assert.equal(round.crayons.length, realLevel(level).crayons)
      assert.equal(new Set(round.crayons).size, round.crayons.length)
      assert.ok(round.crayons.includes(round.color))
    }
  }
})

test("a session never shows the same thing twice", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const things = Array.from({ length: AppConfig.realColors.roundsPerSession }, (_, round) => thingAt(seed, round))
    assert.equal(new Set(things).size, things.length)
  }
  assert.ok(RealThingIds.length >= AppConfig.realColors.roundsPerSession)
})

test("only the real color fits, and the same seed gives the same round", () => {
  const round = makeRealRound(3, 9, 2)
  assert.equal(isRealColor(round, round.color), true)
  assert.equal(isRealColor(round, round.crayons.find((color) => color !== round.color) ?? ""), false)
  assert.deepEqual(makeRealRound(3, 9, 2), round)
})
