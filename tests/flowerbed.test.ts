import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { flowerFits, flowerLevel, isPlanted, makeFlowerRound, missKind, sameFlower } from "../src/engine/flowerbed.ts"

const levels = AppConfig.flowerbed.levels.length

test("every planted spot has its flower in the tray, and the tray has the level's number of choices", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const round = makeFlowerRound(level, seed)
      const spec = flowerLevel(level)
      assert.equal(round.plan.length, spec.slots)
      assert.equal(round.choices.length, spec.choices)
      assert.ok(round.plan.every((flower) => round.choices.some((choice) => sameFlower(choice, flower))))
      round.choices.forEach((choice, index) =>
        assert.ok(round.choices.every((other, at) => at === index || !sameFlower(other, choice)))
      )
      assert.ok(new Set(round.plan.map((flower) => `${flower.color}${flower.tall}`)).size >= 2)
      if (!spec.heights) {
        assert.ok(round.plan.every((flower) => flower.tall))
      }
      assert.deepEqual(makeFlowerRound(level, seed), round)
    }
  }
})

test("pattern rounds repeat a short unit and hide the rest of the row", () => {
  for (let level = 1; level <= levels; level++) {
    const unitRange = flowerLevel(level).unit
    if (unitRange === null) {
      continue
    }
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeFlowerRound(level, seed)
      assert.equal(round.pattern, true)
      assert.ok(round.shown < round.plan.length)
      const unit = round.plan.findIndex(
        (_, length) =>
          length >= unitRange[0] &&
          round.plan.every((flower, index) => {
            const same = round.plan[index % length]
            return same !== undefined && sameFlower(flower, same)
          })
      )
      assert.ok(unit >= unitRange[0] && unit <= unitRange[1])
      assert.ok(round.shown > unit)
    }
  }
})

test("flowers go in from left to right and a near miss says whether color or height was off", () => {
  const round = makeFlowerRound(4, 5)
  const first = round.plan[0]
  assert.ok(first !== undefined)
  assert.equal(flowerFits(round, 0, first), true)
  assert.equal(missKind(round, 0, first), null)
  assert.equal(missKind(round, 0, { ...first, tall: !first.tall }), "height")
  assert.equal(missKind(round, 0, { color: first.color === "red" ? "blue" : "red", tall: first.tall }), "color")
  assert.equal(isPlanted(round, round.plan.length - 1), false)
  assert.equal(isPlanted(round, round.plan.length), true)
})
