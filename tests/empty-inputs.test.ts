import assert from "node:assert/strict"
import { test } from "bun:test"
import { gradientGrid } from "../src/engine/color-steps.ts"
import { sheetPick } from "../src/engine/sticker-maker.ts"
import { levelAt } from "../src/engine/staircase.ts"

test("a gradient without colors has no tiles", () => {
  assert.deepEqual(gradientGrid([], 3, 2), [])
})

test("levelAt clamps to the first and last level", () => {
  const levels = ["one", "two", "three"] as const
  assert.equal(levelAt(levels, -5), "one")
  assert.equal(levelAt(levels, 2), "two")
  assert.equal(levelAt(levels, 40), "three")
})

test("sheetPick fills a partial last round", () => {
  assert.deepEqual(sheetPick(["a", "b", "c"], 4), ["a", "b", "c", "a"])
  assert.deepEqual(sheetPick(["a"], 0), [])
})
