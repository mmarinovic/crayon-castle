import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { OppositePoles } from "../src/constants/opposites.ts"
import { isAnswer, makeOppositesRound, oppositesLevel, poleAmounts, shadeAt, spanAt } from "../src/engine/opposites.ts"
import { toOklab } from "../src/engine/oklab.ts"

const levels = AppConfig.opposites.levels.length
const seeds = Array.from({ length: 60 }, (_, index) => index * 15_485_863 + 5)

test("the asked picture is the one at the asked end of the pair", () => {
  for (let level = 1; level <= levels; level++) {
    const spec = oppositesLevel(level)
    for (const seed of seeds) {
      const round = makeOppositesRound(level, seed, [])
      assert.ok(spec.kinds.includes(round.kind))
      assert.equal(round.amounts.length, 2)
      const asked = round.amounts[round.answer] ?? 0
      const other = round.amounts[1 - round.answer] ?? 0
      const high = OppositePoles[round.kind][0] === round.ask
      assert.equal(asked > other, high)
      assert.ok(isAnswer(round, round.answer))
      assert.ok(!isAnswer(round, 1 - round.answer))
    }
  }
})

test("both ends of a pair get asked", () => {
  const asks = new Set(seeds.map((seed) => makeOppositesRound(1, seed, []).ask))
  assert.ok(asks.has("big") && asks.has("small"))
})

test("the difference gets subtler as the level climbs", () => {
  const gaps = Array.from({ length: levels }, (_, index) => {
    const [high, low] = poleAmounts(oppositesLevel(index + 1).gap)
    return high - low
  })
  gaps.slice(1).forEach((gap, index) => assert.ok(gap < (gaps[index] ?? 0)))
})

test("a round avoids the pairs asked just before", () => {
  for (const seed of seeds) {
    assert.notEqual(makeOppositesRound(1, seed, ["size"]).kind, "size")
  }
})

test("art spans and shades follow the amount", () => {
  assert.equal(spanAt([1, 12], 0), 1)
  assert.equal(spanAt([1, 12], 1), 12)
  const reach = AppConfig.opposites.art.shade
  const light = toOklab(shadeAt("#1E88E5", 0.2, "#FFFFFF", "#000000", reach)).l
  const middle = toOklab(shadeAt("#1E88E5", 0.5, "#FFFFFF", "#000000", reach)).l
  const dark = toOklab(shadeAt("#1E88E5", 0.8, "#FFFFFF", "#000000", reach)).l
  assert.ok(light > middle && middle > dark)
})
