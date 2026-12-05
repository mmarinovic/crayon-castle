import assert from "node:assert/strict"
import { test } from "bun:test"
import { DotPuzzleIds, DotPuzzles } from "../src/constants/dot-to-dot.ts"
import {
  afterTap,
  dotAlphabetFor,
  dotLabel,
  isComplete,
  labelSpot,
  nearestDot,
  puzzleDots,
  simplifyOutline,
  tapDot,
  toDotPoints
} from "../src/engine/dot-to-dot.ts"
import { LanguageCodes } from "../src/generated/locales.ts"

const square = toDotPoints([0.2, 0.2, 0.8, 0.2, 0.8, 0.8, 0.2, 0.8])
const radius = 0.07

test("there are at least ten puzzles with 12 to 30 dots inside the unit box", () => {
  assert.ok(DotPuzzles.length >= 10)
  assert.equal(new Set(DotPuzzles.map((puzzle) => puzzle.id)).size, DotPuzzleIds.length)
  for (const puzzle of DotPuzzles) {
    const dots = toDotPoints(puzzle.dots)
    assert.ok(dots.length >= 12 && dots.length <= 30, `${puzzle.id} has ${dots.length} dots`)
    assert.ok(
      dots.every((dot) => dot.x >= 0 && dot.x <= 1 && dot.y >= 0 && dot.y <= 1),
      puzzle.id
    )
    assert.equal(puzzle.spots.length % 3, 0, puzzle.id)
  }
})

test("every puzzle has letters for each dot in every language", () => {
  for (const language of LanguageCodes) {
    const alphabet = dotAlphabetFor(language)
    for (const puzzle of DotPuzzles) {
      assert.ok(toDotPoints(puzzle.dots).length <= alphabet.length, `${puzzle.id} in ${language}`)
    }
  }
})

test("easy mode keeps at most ten dots and the first one", () => {
  for (const puzzle of DotPuzzles) {
    const easy = puzzleDots(puzzle.dots, true, 10)
    assert.ok(easy.length <= 10 && easy.length >= 3, puzzle.id)
    assert.deepEqual(easy[0], toDotPoints(puzzle.dots)[0])
  }
})

test("simplifying drops the flattest points first", () => {
  const withMiddle = toDotPoints([0.2, 0.2, 0.5, 0.2, 0.8, 0.2, 0.8, 0.8, 0.2, 0.8])
  assert.deepEqual(simplifyOutline(withMiddle, 4), square)
})

test("a tap finds the nearest dot within reach", () => {
  assert.equal(nearestDot(square, { x: 0.82, y: 0.22 }, radius), 1)
  assert.equal(nearestDot(square, { x: 0.5, y: 0.5 }, radius), null)
})

test("only the next dot connects", () => {
  assert.deepEqual(tapDot(square, 0, { x: 0.21, y: 0.19 }, radius), { _tag: "Connected", index: 0 })
  assert.deepEqual(tapDot(square, 1, { x: 0.8, y: 0.8 }, radius), { _tag: "Wrong", index: 2 })
  assert.deepEqual(tapDot(square, 2, { x: 0.2, y: 0.2 }, radius), { _tag: "Missed" })
  assert.deepEqual(tapDot(square, 2, { x: 0.5, y: 0.5 }, radius), { _tag: "Missed" })
  assert.equal(afterTap(1, { _tag: "Connected", index: 1 }), 2)
  assert.equal(afterTap(1, { _tag: "Wrong", index: 3 }), 1)
})

test("the next dot wins even when another dot is nearer", () => {
  const close = toDotPoints([0.5, 0.5, 0.54, 0.5, 0.9, 0.9])
  assert.deepEqual(tapDot(close, 1, { x: 0.51, y: 0.5 }, radius), { _tag: "Connected", index: 1 })
})

test("the shape closes after the last dot", () => {
  assert.ok(!isComplete(square, 3))
  assert.ok(isComplete(square, 4))
  assert.deepEqual(tapDot(square, 4, { x: 0.2, y: 0.2 }, radius), { _tag: "Missed" })
})

test("labels sit outside the shape", () => {
  const spot = labelSpot(square, 1, 0.05)
  assert.ok(spot.x > 0.8 || spot.y < 0.2)
  const top = labelSpot(toDotPoints([0.5, 0.2, 0.8, 0.8, 0.2, 0.8]), 0, 0.05)
  assert.ok(top.y < 0.2)
})

test("labels are numbers or the language's letters", () => {
  assert.equal(dotLabel(0, "numbers", dotAlphabetFor("en")), "1")
  assert.equal(dotLabel(2, "letters", dotAlphabetFor("en")), "C")
  assert.equal(dotLabel(3, "letters", dotAlphabetFor("hr")), "Č")
  assert.equal(dotLabel(40, "letters", dotAlphabetFor("en")), "41")
})
