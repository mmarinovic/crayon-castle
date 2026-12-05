import assert from "node:assert/strict"
import { test } from "bun:test"
import { StepsLevels } from "../src/constants/color-steps.ts"
import {
  findHint,
  gradientGrid,
  isPlaced,
  isSolved,
  lockedPositions,
  shuffleTiles,
  swapTiles,
  nextBoardIndex,
  stepsTiles
} from "../src/engine/color-steps.ts"
import { fromOklab, toOklab } from "../src/engine/oklab.ts"
import { seededRandom } from "../src/engine/random.ts"

test("a color survives the trip through OKLab", () => {
  for (const hex of ["#000000", "#ffffff", "#ff5c8a", "#2ec4b6", "#7b61ff", "#ffd23f"]) {
    assert.equal(fromOklab(toOklab(hex)), hex)
  }
})

test("white is fully light and black has no lightness in OKLab", () => {
  assert.ok(Math.abs(toOklab("#ffffff").l - 1) < 1e-3)
  assert.ok(Math.abs(toOklab("#000000").l) < 1e-9)
})

test("a row starts and ends on its two colors and steps evenly in lightness", () => {
  const row = gradientGrid(["#000000", "#ffffff"], 5, 1)
  assert.equal(row[0], "#000000")
  assert.equal(row[4], "#ffffff")
  const lightness = row.map((hex) => toOklab(hex).l)
  const steps = lightness.slice(1).map((value, index) => value - (lightness[index] ?? 0))
  for (const step of steps) {
    assert.ok(Math.abs(step - 0.25) < 0.01)
  }
})

test("a grid puts its four colors on the corners", () => {
  const colors = ["#ff595e", "#ffca3a", "#1982c4", "#8ac926"]
  const grid = gradientGrid(colors, 5, 6)
  assert.equal(grid.length, 30)
  assert.equal(grid[0], colors[0])
  assert.equal(grid[4], colors[1])
  assert.equal(grid[25], colors[2])
  assert.equal(grid[29], colors[3])
})

test("every level has distinct tiles and something to move", () => {
  for (const level of StepsLevels) {
    const grid = gradientGrid(level.colors, level.columns, level.rows)
    assert.equal(new Set(grid).size, grid.length, level.id)
    const locked = lockedPositions(level.columns, level.rows, level.locks)
    assert.ok(grid.length - locked.length >= 3, level.id)
  }
})

test("the corners are always locked", () => {
  assert.deepEqual(lockedPositions(5, 1, "corners"), [0, 4])
  assert.deepEqual(lockedPositions(4, 4, "corners"), [0, 3, 12, 15])
  assert.equal(lockedPositions(5, 6, "frame").length, 18)
  assert.deepEqual(lockedPositions(3, 3, "dots"), [0, 2, 6, 8])
})

test("shuffling keeps locked tiles home and never hands out a solved puzzle", () => {
  for (const level of StepsLevels) {
    const colors = gradientGrid(level.colors, level.columns, level.rows)
    const locked = lockedPositions(level.columns, level.rows, level.locks)
    for (let seed = 0; seed < 300; seed++) {
      const order = shuffleTiles(colors, locked, seededRandom(seed))
      assert.equal(isSolved(order, colors), false)
      assert.deepEqual(
        [...order].sort((a, b) => a - b),
        colors.map((_, index) => index)
      )
      for (const position of locked) {
        assert.equal(order[position], position)
      }
    }
  }
})

test("swapping moves two tiles and refuses locked ones", () => {
  const order = [0, 2, 1, 3]
  assert.deepEqual(swapTiles(order, 1, 2, [0, 3]), [0, 1, 2, 3])
  assert.equal(swapTiles(order, 0, 2, [0, 3]), order)
  assert.equal(swapTiles(order, 1, 1, [0, 3]), order)
})

test("following the hints always solves the puzzle", () => {
  for (const level of StepsLevels) {
    const colors = gradientGrid(level.colors, level.columns, level.rows)
    const locked = lockedPositions(level.columns, level.rows, level.locks)
    let order = shuffleTiles(colors, locked, seededRandom(7))
    for (let step = 0; step < colors.length && !isSolved(order, colors); step++) {
      const hint = findHint(order, colors)
      assert.ok(hint !== null)
      assert.equal(isPlaced(order, colors, hint.from), false)
      order = swapTiles(order, hint.from, hint.to, locked)
      assert.equal(isPlaced(order, colors, hint.to), true)
    }
    assert.equal(isSolved(order, colors), true, level.id)
    assert.equal(findHint(order, colors), null)
  }
})

test("every level's tiles are its gradient with the locked tiles of its pattern", () => {
  for (const level of StepsLevels) {
    const tiles = stepsTiles(level)
    assert.equal(tiles.colors.length, level.columns * level.rows)
    assert.ok(tiles.locked.every((position) => position >= 0 && position < tiles.colors.length))
  }
})

test("after a solve the next board is the following one, or the one the ladder moved to", () => {
  assert.equal(nextBoardIndex(true, 3, 2, 9), 3)
  assert.equal(nextBoardIndex(true, 9, 8, 9), 0)
  assert.equal(nextBoardIndex(false, 5, 2, 9), 4)
})
