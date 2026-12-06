import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  extraTaps,
  isFlowing,
  makePipeRound,
  minimumTaps,
  openings,
  pipeLevel,
  solvingTaps,
  traceFlow
} from "../src/engine/paint-pipes.ts"

const levels = AppConfig.paintPipes.levels.length

test("every board starts broken and the fewest taps make the paint reach each bucket", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const round = makePipeRound(level, seed)
      const spec = pipeLevel(level)
      assert.equal(round.tiles.length, spec.columns * spec.rows)
      assert.equal(round.lines.length, spec.colors)
      assert.equal(new Set(round.lines.map((line) => line.color)).size, spec.colors)
      assert.equal(isFlowing(round, []), false, `level ${level} seed ${seed}`)
      const taps = solvingTaps(round)
      assert.equal(taps.length, minimumTaps(round))
      assert.equal(isFlowing(round, taps), true, `level ${level} seed ${seed}`)
      assert.equal(extraTaps(round, taps), 0)
    }
  }
})

test("two paints flow in their own half of the board", () => {
  const round = makePipeRound(levels, 9)
  const flow = traceFlow(round, solvingTaps(round))
  const half = round.rows / 2
  const rows = flow.cells.map((cells) => cells.map((cell) => Math.floor(cell / round.columns)))
  assert.ok(rows[0]?.every((row) => row < half))
  assert.ok(rows[1]?.every((row) => row >= half))
})

test("a pipe turns a quarter each tap and a straight one looks the same after two", () => {
  assert.deepEqual(openings("straight", 0), [3, 1])
  assert.deepEqual(openings("straight", 1), [0, 2])
  assert.deepEqual(openings("bend", 0), [0, 1])
  assert.deepEqual(openings("bend", 3), [3, 0])
  const round = makePipeRound(2, 4)
  const spare = [...solvingTaps(round), 0, 0, 0, 0]
  assert.equal(isFlowing(round, spare), true)
  assert.equal(extraTaps(round, spare), 4)
})
