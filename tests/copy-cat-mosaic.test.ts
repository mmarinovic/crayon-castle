import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  Blank,
  blankGrid,
  correctCount,
  designBoard,
  fitsTwist,
  isFull,
  isSolved,
  makeDesign,
  mirrorGrid,
  nextHintCell,
  paintCell,
  sourceCell,
  targetOf,
  turnGrid,
  wrongCells
} from "../src/engine/copy-cat-mosaic.ts"
import type { CopyLevel } from "../src/engine/copy-cat-mosaic.ts"
import { seededRandom } from "../src/engine/random.ts"

const config = AppConfig.copyCatMosaic
const levels: ReadonlyArray<CopyLevel> = config.levels

test("a mirror flips each row and a turn rotates a quarter clockwise", () => {
  const grid = [0, 1, 2, 3]
  assert.deepEqual(mirrorGrid(grid, 2), [1, 0, 3, 2])
  assert.deepEqual(turnGrid(grid, 2), [2, 0, 3, 1])
  assert.deepEqual(turnGrid(turnGrid(turnGrid(turnGrid(grid, 2), 2), 2), 2), grid)
  assert.deepEqual(mirrorGrid(mirrorGrid([0, 1, 2, 3, 4, 5, 6, 7, 8], 3), 3), [0, 1, 2, 3, 4, 5, 6, 7, 8])
})

test("every target cell reads its color from the matching design cell", () => {
  for (const twist of ["copy", "mirror", "turn", "memory"] as const) {
    const design = Array.from({ length: 16 }, (_, cell) => cell)
    const target = targetOf(design, 4, twist)
    target.forEach((color, cell) => assert.equal(color, design[sourceCell(cell, 4, twist)]))
  }
})

test("designs use every color and are never the same after a mirror or a turn", () => {
  for (const [index, level] of levels.entries()) {
    for (let seed = 1; seed < 60; seed++) {
      const design = makeDesign(level, config.clump, seededRandom(seed))
      assert.equal(design.length, level.size * level.size, `level ${index + 1}`)
      assert.ok(fitsTwist(design, level.size, level.colors, level.twist), `level ${index + 1} seed ${seed}`)
      assert.ok(design.every((color) => color >= 0 && color < level.colors))
    }
  }
})

test("grids grow from 2x2 to 6x6 with mirror, turn and memory rounds later on", () => {
  assert.equal(levels[0]?.size, 2)
  assert.equal(levels.at(-1)?.size, 6)
  assert.ok(levels.some((level) => level.twist === "mirror"))
  assert.ok(levels.some((level) => level.twist === "turn"))
  assert.ok(levels.some((level) => level.twist === "memory"))
  assert.equal(levels.length, config.ladder.maxLevel)
})

test("checking a painted grid finds wrong tiles, blanks and the solved state", () => {
  const target = [0, 1, 1, 0]
  const painted = [0, 0, Blank, Blank]
  assert.deepEqual(wrongCells(target, painted), [1])
  assert.equal(nextHintCell(target, painted), 1)
  assert.equal(nextHintCell(target, [0, 1, Blank, 0]), 2)
  assert.equal(correctCount(target, painted), 1)
  assert.equal(isFull(painted), false)
  assert.equal(isFull(blankGrid(2)), false)
  assert.equal(isSolved(target, [0, 1, 1, 0]), true)
  assert.equal(nextHintCell(target, [0, 1, 1, 0]), null)
})

test("painting the last right tile solves the copy", () => {
  const target = [0, 1, 1, 0]
  const result = paintCell(target, [0, 1, 1, Blank], 3, 0, false, 2)
  assert.deepEqual(result, { painted: [0, 1, 1, 0], solved: true, wrong: [], mistakes: 0 })
})

test("instant levels wobble a wrong tile at once and count one mistake", () => {
  const target = [0, 1, 1, 0]
  assert.deepEqual(paintCell(target, blankGrid(2), 1, 0, true, 2), {
    painted: [Blank, 0, Blank, Blank],
    solved: false,
    wrong: [1],
    mistakes: 1
  })
  assert.equal(paintCell(target, blankGrid(2), 1, 1, true, 2).wrong.length, 0)
})

test("other levels wait for a full board, then wobble every wrong tile and count at most the cap", () => {
  const target = [0, 1, 1, 0]
  assert.deepEqual(paintCell(target, blankGrid(2), 0, 1, false, 2), {
    painted: [1, Blank, Blank, Blank],
    solved: false,
    wrong: [],
    mistakes: 0
  })
  assert.deepEqual(paintCell(target, [1, 0, 0, Blank], 3, 1, false, 2), {
    painted: [1, 0, 0, 1],
    solved: false,
    wrong: [0, 1, 2, 3],
    mistakes: 2
  })
  assert.deepEqual(paintCell(target, [0, 1, 0, Blank], 3, 0, false, 2).wrong, [2])
})

test("designing together keeps the board between three and five tiles wide with at least three colors", () => {
  const sizes = { min: 3, max: 5 }
  assert.deepEqual(designBoard({ size: 2, colors: 2, twist: "copy", instant: true }, sizes, 3), { size: 3, colors: 3 })
  assert.deepEqual(designBoard({ size: 6, colors: 5, twist: "turn", instant: false }, sizes, 3), { size: 5, colors: 5 })
})
