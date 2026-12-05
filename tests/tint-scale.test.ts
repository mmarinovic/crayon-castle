import assert from "node:assert/strict"
import { test } from "bun:test"
import { PaintCorners } from "../src/constants/palette.ts"
import { mixPaint } from "../src/engine/mix.ts"
import {
  addUnit,
  EmptyRecipe,
  goalOf,
  hintAfterDrop,
  isFull,
  jarColor,
  needsPourOut,
  nextTintStep,
  sameRatio,
  TintLevelCount,
  tintPuzzle,
  tintStatus,
  toDrops,
  unitsOf
} from "../src/engine/tint-scale.ts"
import type { Recipe, TintPuzzle } from "../src/engine/tint-scale.ts"
import { seededRandom } from "../src/engine/random.ts"

const recipe = (parts: Partial<Recipe>): Recipe => ({ ...EmptyRecipe, ...parts })

const solve = (puzzle: TintPuzzle): Recipe => {
  let added = EmptyRecipe
  for (let guard = 0; guard < 40; guard++) {
    const step = nextTintStep(puzzle, added)
    if (step === "empty" || tintStatus(puzzle, added) === "solved") {
      return added
    }
    added = addUnit(added, step)
  }
  return added
}

test("the same ratio in a bigger jar is the same color", () => {
  const small = recipe({ red: 1, milk: 1 })
  const big = recipe({ red: 3, milk: 3 })
  assert.equal(sameRatio(small, big), true)
  assert.equal(mixPaint(toDrops(small), PaintCorners), mixPaint(toDrops(big), PaintCorners))
  assert.equal(sameRatio(small, recipe({ red: 1, milk: 3 })), false)
  assert.equal(sameRatio(EmptyRecipe, small), false)
})

test("a jar is solved only when it is full and balanced", () => {
  const puzzle: TintPuzzle = {
    target: recipe({ red: 1, milk: 1 }),
    preset: EmptyRecipe,
    capacity: 4,
    droppers: ["red", "milk"],
    showRecipe: true
  }
  assert.deepEqual(goalOf(puzzle), recipe({ red: 2, milk: 2 }))
  assert.equal(tintStatus(puzzle, EmptyRecipe), "empty")
  assert.equal(tintStatus(puzzle, recipe({ red: 1 })), "working")
  assert.equal(tintStatus(puzzle, recipe({ red: 1, milk: 1 })), "same")
  assert.equal(tintStatus(puzzle, recipe({ red: 2, milk: 2 })), "solved")
  assert.equal(tintStatus(puzzle, recipe({ red: 3 })), "spoiled")
  assert.equal(nextTintStep(puzzle, recipe({ red: 3 })), "empty")
  assert.equal(isFull(puzzle, recipe({ red: 2, milk: 2 })), true)
})

test("the milk already in the jar counts toward the recipe", () => {
  const puzzle: TintPuzzle = {
    target: recipe({ blue: 2, milk: 3 }),
    preset: recipe({ milk: 3 }),
    capacity: 5,
    droppers: ["blue"],
    showRecipe: true
  }
  assert.equal(tintStatus(puzzle, recipe({ blue: 1 })), "working")
  assert.equal(nextTintStep(puzzle, recipe({ blue: 1 })), "blue")
  assert.equal(tintStatus(puzzle, recipe({ blue: 2 })), "solved")
})

test("every level makes puzzles that the hints can solve", () => {
  for (let level = 1; level <= TintLevelCount; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const puzzle = tintPuzzle(level, seededRandom(seed * 31 + level))
      const scale = puzzle.capacity / unitsOf(puzzle.target)
      assert.equal(Number.isInteger(scale), true, `level ${level} seed ${seed} scales evenly`)
      assert.ok(puzzle.capacity <= 8, `level ${level} fits in the jar`)
      assert.ok(unitsOf(puzzle.preset) < puzzle.capacity)
      assert.equal(tintStatus(puzzle, solve(puzzle)), "solved", `level ${level} seed ${seed} is solvable`)
    }
  }
})

test("younger levels use one jar size and older levels scale the recipe", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const easy = tintPuzzle(1, seededRandom(seed))
    assert.equal(unitsOf(easy.target), easy.capacity)
    assert.equal(easy.droppers.length, 1)
    const scaled = tintPuzzle(7, seededRandom(seed))
    assert.ok(scaled.capacity > unitsOf(scaled.target))
  }
})

test("a spoiled jar, or a full one that still misses, asks to pour out", () => {
  assert.equal(hintAfterDrop("spoiled", false), "empty")
  assert.equal(hintAfterDrop("working", true), "empty")
  assert.equal(hintAfterDrop("working", false), null)
  assert.equal(hintAfterDrop("same", true), null)
  assert.equal(needsPourOut("spoiled", false), true)
  assert.equal(needsPourOut("same", true), true)
  assert.equal(needsPourOut("solved", true), false)
  assert.equal(needsPourOut("working", false), false)
})

test("a jar's color is the mix of its drops, and an empty jar has none", () => {
  assert.equal(jarColor(EmptyRecipe), mixPaint(toDrops(EmptyRecipe), PaintCorners))
  assert.equal(jarColor({ ...EmptyRecipe, red: 2 }), mixPaint(toDrops({ ...EmptyRecipe, red: 2 }), PaintCorners))
  assert.notEqual(jarColor({ ...EmptyRecipe, red: 1 }), null)
})
