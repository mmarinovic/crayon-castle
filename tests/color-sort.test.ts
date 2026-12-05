import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { countIn, isSorted, makeSortRound, shadeOf, sortLevel, sortsInto, toyAt } from "../src/engine/color-sort.ts"
import { toOklab } from "../src/engine/oklab.ts"

const levels = AppConfig.colorSort.levels.length

test("every toy belongs in one of the baskets on the table, and every basket gets a toy", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const round = makeSortRound(level, seed)
      const ids = round.baskets.map((basket) => basket.id)
      assert.equal(round.baskets.length, sortLevel(level).baskets)
      assert.equal(round.toys.length, sortLevel(level).toys)
      assert.ok(round.toys.every((toy) => ids.includes(toy.basket)))
      assert.ok(ids.every((id) => round.toys.some((toy) => toy.basket === id)))
    }
  }
})

test("light shades are lighter than the plain color and dark shades darker", () => {
  for (const hue of ["red", "blue", "yellow", "green", "orange", "purple"] as const) {
    const light = toOklab(shadeOf(hue, "light")).l
    const middle = toOklab(shadeOf(hue, "middle")).l
    const dark = toOklab(shadeOf(hue, "dark")).l
    assert.ok(light > middle && middle > dark, hue)
  }
})

test("shade levels sort by light and dark, and the mixed ones use more than one color", () => {
  const round = makeSortRound(5, 9)
  assert.equal(round.mode, "shade")
  assert.deepEqual(
    round.baskets.map((basket) => basket.id),
    ["light", "dark"]
  )
  assert.ok(new Set(round.toys.map((toy) => toy.color)).size > 2)
})

test("toys are sorted one at a time into the right basket", () => {
  const round = makeSortRound(2, 4)
  const first = toyAt(round, 0)
  assert.ok(first !== null)
  const other = round.baskets.find((basket) => basket.id !== first.basket)
  assert.ok(other !== undefined)
  assert.equal(sortsInto(round, 0, first.basket), true)
  assert.equal(sortsInto(round, 0, other.id), false)
  assert.equal(countIn(round, 1, first.basket), 1)
  assert.equal(isSorted(round, round.toys.length), true)
  assert.equal(toyAt(round, round.toys.length), null)
})
