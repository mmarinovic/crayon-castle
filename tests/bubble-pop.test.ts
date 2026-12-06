import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { ShadeInks } from "../src/constants/named-shades.ts"
import { bubbleFits, bubbleLevel, isPopDone, makeBubbleRound, poppedTargets } from "../src/engine/bubble-pop.ts"
import { oklabDistance } from "../src/engine/oklab.ts"

const levels = AppConfig.bubblePop.levels.length

const nearest = (level: number, seed: number): number => {
  const round = makeBubbleRound(level, seed)
  return Math.min(
    ...round.bubbles
      .filter((bubble) => bubble.color !== round.target)
      .map((bubble) => oklabDistance(ShadeInks[round.target], ShadeInks[bubble.color]))
  )
}

test("each round has enough bubbles of the called color, spread across the water", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const round = makeBubbleRound(level, seed)
      const spec = bubbleLevel(level)
      assert.equal(round.bubbles.length, spec.bubbles)
      assert.ok(round.count >= spec.count[0] && round.count <= spec.count[1])
      const targets = round.bubbles.filter((bubble) => bubble.color === round.target).length
      assert.ok(targets > round.count, `level ${level} seed ${seed}`)
      assert.equal(new Set(round.bubbles.map((bubble) => bubble.color)).size, spec.colors)
      for (const bubble of round.bubbles) {
        assert.ok(bubble.x >= 8 && bubble.x <= 92)
        assert.ok(bubble.phase >= 0 && bubble.phase < 1)
      }
    }
  }
})

test("later levels mix in colors that look closer to the called one", () => {
  const seeds = Array.from({ length: 40 }, (_, index) => index + 1)
  const average = (level: number) => seeds.reduce((sum, seed) => sum + nearest(level, seed), 0) / seeds.length
  assert.ok(average(levels) < average(1))
})

test("only called bubbles pop, and the round ends at the asked count", () => {
  const round = makeBubbleRound(2, 17)
  const wrong = round.bubbles.find((bubble) => bubble.color !== round.target)
  assert.ok(wrong !== undefined)
  assert.equal(bubbleFits(round, [], wrong.id), false)
  const popped: Array<number> = []
  for (const bubble of round.bubbles) {
    if (bubbleFits(round, popped, bubble.id)) {
      popped.push(bubble.id)
    }
  }
  assert.equal(poppedTargets(round, popped), round.count)
  assert.equal(isPopDone(round, popped), true)
  assert.deepEqual(makeBubbleRound(2, 17), round)
})
