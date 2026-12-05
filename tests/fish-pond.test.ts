import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { caughtFor, fishFits, fishLevel, isCatchDone, makeFishRound } from "../src/engine/fish-pond.ts"

const levels = AppConfig.fishPond.levels.length

test("the pond always holds enough fish of every wanted color, each in its own spot", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeFishRound(level, seed)
      const spec = fishLevel(level)
      assert.ok(round.fish.length >= spec.pond)
      for (const want of round.wants) {
        const matching = round.fish.filter((fish) => want.color === null || fish.color === want.color)
        assert.ok(matching.length >= want.count, `level ${level} seed ${seed}`)
        assert.ok(want.count >= spec.count[0] && want.count <= spec.count[1])
      }
      const places = round.fish.map((fish) => `${fish.x}-${fish.y}`)
      assert.equal(new Set(places).size, places.length)
    }
  }
})

test("only wanted fish can be caught, and the catch ends at the asked number", () => {
  const round = makeFishRound(6, 17)
  const caught: Array<number> = []
  for (const fish of round.fish) {
    if (fishFits(round, caught, fish.id)) {
      caught.push(fish.id)
    }
  }
  assert.equal(isCatchDone(round, caught), true)
  for (const want of round.wants) {
    assert.equal(caughtFor(round, caught, want), want.count)
  }
  const unwanted = round.fish.find((fish) => !caught.includes(fish.id))
  if (unwanted !== undefined) {
    assert.equal(fishFits(round, caught, unwanted.id), false)
  }
  assert.deepEqual(makeFishRound(6, 17), round)
})
