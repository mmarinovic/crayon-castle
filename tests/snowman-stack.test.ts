import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  ballFits,
  biggestLeft,
  isStacked,
  makeSnowRound,
  snowLevel,
  stackedBalls
} from "../src/engine/snowman-stack.ts"

const levels = AppConfig.snowmanStack.levels.length

test("every round has balls of clearly different sizes", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const round = makeSnowRound(level, seed)
      assert.equal(round.balls.length, snowLevel(level).balls)
      const sizes = round.balls.map((ball) => ball.size).sort((a, b) => b - a)
      sizes.forEach((size, index) => {
        const bigger = sizes[index - 1]
        if (bigger !== undefined) {
          assert.ok(bigger - size >= bigger * snowLevel(level).step - 0.001, `level ${level} seed ${seed}`)
        }
      })
    }
  }
})

test("balls stack from the biggest to the smallest", () => {
  const round = makeSnowRound(levels, 12)
  const stacked: Array<number> = []
  while (!isStacked(round, stacked)) {
    const next = biggestLeft(round, stacked)
    assert.ok(next !== null)
    const smaller = round.balls.find((ball) => !stacked.includes(ball.id) && ball.id !== next.id)
    if (smaller !== undefined) {
      assert.equal(ballFits(round, stacked, smaller.id), false)
    }
    assert.equal(ballFits(round, stacked, next.id), true)
    stacked.push(next.id)
  }
  const sizes = stackedBalls(round, stacked).map((ball) => ball.size)
  assert.deepEqual(
    sizes,
    [...sizes].sort((a, b) => b - a)
  )
  assert.equal(biggestLeft(round, stacked), null)
  assert.deepEqual(makeSnowRound(4, 9), makeSnowRound(4, 9))
})
