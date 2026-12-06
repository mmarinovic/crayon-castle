import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  filledCount,
  fillsFor,
  isMandalaDone,
  makeMandala,
  mandalaLevel,
  mandalaSvg,
  paintArea
} from "../src/engine/mandala.ts"

const levels = AppConfig.mandala.levels.length

test("every mandala has a middle and two areas per ring, each repeated around the circle", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const mandala = makeMandala(level, seed)
      const spec = mandalaLevel(level)
      assert.equal(mandala.folds, spec.folds)
      assert.equal(mandala.kinds.length, spec.rings)
      assert.equal(mandala.areas.length, 1 + spec.rings * 2)
      for (const area of mandala.areas) {
        assert.ok(area.copies.length === 1 || area.copies.length === spec.folds, `level ${level} seed ${seed}`)
        for (const d of area.copies) {
          assert.doesNotMatch(d, /NaN|Infinity/)
        }
      }
      mandala.kinds.slice(1).forEach((kind, index) => assert.notEqual(kind, mandala.kinds[index]))
    }
  }
})

test("a mandala is the same for the same level and seed", () => {
  assert.deepEqual(makeMandala(4, 77), makeMandala(4, 77))
})

test("painting an area colors it alone, and the mandala is done once every area has a color", () => {
  const mandala = makeMandala(2, 5)
  const blank = fillsFor(mandala, [])
  assert.equal(filledCount(blank), 0)
  assert.equal(isMandalaDone(blank), false)
  const once = paintArea(mandala, blank, 1, "rose")
  assert.deepEqual(
    once.map((fill) => fill !== null),
    mandala.areas.map((_, index) => index === 1)
  )
  const all = mandala.areas.reduce((fills, _, index) => paintArea(mandala, fills, index, "mint"), blank)
  assert.equal(isMandalaDone(all), true)
  assert.equal(paintArea(mandala, all, 1, "gold")[1], "gold")
})

test("the saved picture draws every copy of every area in its color", () => {
  const mandala = makeMandala(3, 9)
  const svg = mandalaSvg(mandala, () => "#123456", "#000000", "#FFFFFF", 400)
  const copies = mandala.areas.reduce((count, area) => count + area.copies.length, 0)
  assert.equal(svg.match(/fill="#123456"/g)?.length, copies)
  assert.match(svg, /^<svg [^>]*width="400"/)
})
