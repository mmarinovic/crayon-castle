import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { SunbeamLevels } from "../src/constants/sunbeam-split.ts"
import { ageStartLevel } from "../src/engine/level-session.ts"
import {
  applyVariant,
  Blue,
  East,
  fewestTaps,
  gemIndexes,
  Green,
  hintPiece,
  isSolved,
  North,
  reflect,
  Red,
  solutions,
  South,
  startStates,
  tapPiece,
  trace,
  variantsFor,
  West,
  White
} from "../src/engine/sunbeam-split.ts"
import type { Board } from "../src/engine/sunbeam-split.ts"

const ladder = AppConfig.sunbeamSplit.ladder

const lamp = (x: number, y: number, dir: 0 | 1 | 2 | 3, color: number) => ({ kind: "lamp" as const, x, y, dir, color })
const gem = (x: number, y: number, color: number) => ({ kind: "gem" as const, x, y, color })

test("mirrors bounce light at right angles", () => {
  assert.equal(reflect(East, 0), North)
  assert.equal(reflect(North, 0), East)
  assert.equal(reflect(East, 1), South)
  assert.equal(reflect(West, 1), North)
})

test("two colored beams on one gem add up", () => {
  const board: Board = {
    cols: 3,
    rows: 3,
    pieces: [lamp(0, 1, East, Red), lamp(1, 0, South, Green), gem(1, 1, Red | Green)]
  }
  const lit = trace(board, startStates(board))
  assert.equal(lit.gems[2], Red | Green)
  assert.ok(isSolved(board, startStates(board)))
})

test("red, green and blue light make white", () => {
  const board: Board = {
    cols: 3,
    rows: 3,
    pieces: [lamp(0, 1, East, Red), lamp(1, 0, South, Green), lamp(2, 1, West, Blue), gem(1, 1, White)]
  }
  assert.ok(isSolved(board, startStates(board)))
})

test("a prism fans white light into red, green and blue", () => {
  const board: Board = {
    cols: 5,
    rows: 5,
    pieces: [lamp(0, 2, East, White), { kind: "prism", x: 2, y: 2 }, gem(2, 0, Red), gem(4, 2, Green), gem(2, 4, Blue)]
  }
  const lit = trace(board, startStates(board))
  assert.deepEqual(
    gemIndexes(board).map((index) => lit.gems[index]),
    [Red, Green, Blue]
  )
})

test("a filter keeps only its own color and a shutter makes a colored shadow", () => {
  const filtered: Board = {
    cols: 4,
    rows: 1,
    pieces: [lamp(0, 0, East, White), { kind: "filter", x: 1, y: 0, options: [Red, Blue], start: 1 }, gem(3, 0, Blue)]
  }
  assert.ok(isSolved(filtered, startStates(filtered)))
  const stage: Board = {
    cols: 3,
    rows: 4,
    pieces: [
      lamp(0, 1, East, Red),
      lamp(1, 3, North, Blue),
      { kind: "shutter", x: 1, y: 2, start: 1 },
      gem(1, 1, Red | Blue)
    ]
  }
  const closed = startStates(stage)
  assert.equal(trace(stage, closed).gems[3], Red)
  assert.equal(trace(stage, tapPiece(stage, closed, 2)).gems[3], Red | Blue)
})

test("a splitter sends light both ways", () => {
  const board: Board = {
    cols: 3,
    rows: 3,
    pieces: [lamp(0, 1, East, White), { kind: "splitter", x: 1, y: 1, start: 0 }, gem(2, 1, White), gem(1, 0, White)]
  }
  assert.ok(isSolved(board, startStates(board)))
})

test("tapping cycles a piece and leaves fixed pieces alone", () => {
  const board: Board = {
    cols: 4,
    rows: 1,
    pieces: [
      lamp(0, 0, East, White),
      { kind: "filter", x: 1, y: 0, options: [Red, Green, Blue], start: 0 },
      gem(3, 0, Blue)
    ]
  }
  const start = startStates(board)
  assert.deepEqual(tapPiece(board, start, 0), start)
  assert.deepEqual(tapPiece(board, tapPiece(board, start, 1), 1), [0, 2, 0])
  assert.equal(fewestTaps(board, start), 2)
  assert.equal(hintPiece(board, start), 1)
})

test("light caught in a mirror loop stops", () => {
  const board: Board = {
    cols: 3,
    rows: 3,
    pieces: [
      lamp(1, 1, East, Red),
      { kind: "mirror", x: 2, y: 1, start: 0 },
      { kind: "mirror", x: 2, y: 0, start: 1 },
      { kind: "mirror", x: 0, y: 0, start: 0 },
      { kind: "mirror", x: 0, y: 2, start: 1 },
      { kind: "mirror", x: 2, y: 2, start: 0 }
    ]
  }
  assert.ok(trace(board, startStates(board)).halves.length > 0)
})

test("every level starts unlit and can be solved in every variant", () => {
  SunbeamLevels.forEach((boards) =>
    boards.forEach((board) => {
      assert.ok(solutions(board).length > 0)
      assert.ok(!isSolved(board, startStates(board)))
      for (const variant of variantsFor(board)) {
        const moved = applyVariant(board, variant)
        const start = startStates(moved)
        assert.ok(!isSolved(moved, start))
        assert.equal(fewestTaps(moved, start), fewestTaps(board, startStates(board)))
      }
    })
  )
})

test("levels get harder band by band", () => {
  const effort = SunbeamLevels.map((boards) =>
    Math.max(...boards.map((board) => fewestTaps(board, startStates(board))))
  )
  const youngest = effort[ageStartLevel("3-4", [], ladder) - 1]
  const hardest = effort.at(-1)
  assert.ok(youngest !== undefined && youngest <= 2)
  assert.ok(hardest !== undefined && hardest >= 4)
  assert.ok(
    SunbeamLevels.slice(ageStartLevel("7-8", [], ladder) - 1).every((boards) =>
      boards.every((board) => board.pieces.some((piece) => piece.kind === "prism"))
    )
  )
})

test("the sunbeam ladder has one level per board set", () => {
  assert.equal(ladder.maxLevel, SunbeamLevels.length)
})
