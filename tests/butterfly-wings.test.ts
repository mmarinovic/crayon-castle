import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { WingShapes } from "../src/constants/butterfly-wings.ts"
import { isButterflyDone, makeButterfly, paintFits, targetOf, wingLevel } from "../src/engine/butterfly-wings.ts"

const levels = AppConfig.butterflyWings.levels.length

test("every area gets a crayon color that differs from the wing it sits on", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const butterfly = makeButterfly(level, seed)
      assert.equal(butterfly.areas.length, wingLevel(level).areas)
      for (const area of butterfly.areas) {
        const color = targetOf(butterfly, area)
        assert.ok(color !== null && butterfly.crayons.includes(color))
        const parent = WingShapes[area].on
        if (parent !== null) {
          assert.notEqual(color, targetOf(butterfly, parent), `level ${level} seed ${seed}`)
        }
      }
      if (butterfly.areas.length > 1) {
        assert.notEqual(targetOf(butterfly, "upper"), targetOf(butterfly, "lower"))
      }
    }
  }
})

test("only the matching color fits and the wing is done when every area is painted", () => {
  const butterfly = makeButterfly(5, 11)
  const upper = targetOf(butterfly, "upper")
  assert.ok(upper !== null)
  assert.equal(paintFits(butterfly, "upper", upper), true)
  assert.equal(paintFits(butterfly, "upper", "brown"), false)
  assert.equal(isButterflyDone(butterfly, butterfly.areas.slice(1)), false)
  assert.equal(isButterflyDone(butterfly, butterfly.areas), true)
  assert.deepEqual(makeButterfly(5, 11), butterfly)
})
