import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  cardsAtLevel,
  dealMemory,
  flipCard,
  levelOfCards,
  memoryMistakes,
  memoryRoundRules
} from "../src/engine/memory.ts"
import { seededRandom } from "../src/engine/random.ts"

const counts = [6, 8, 12, 16] as const

test("each level deals its own number of cards and back", () => {
  assert.equal(cardsAtLevel(counts, 1), 6)
  assert.equal(cardsAtLevel(counts, 3), 12)
  assert.equal(cardsAtLevel(counts, 9), 16)
  assert.equal(cardsAtLevel(counts, 0), 6)
  for (const [index, count] of counts.entries()) {
    assert.equal(levelOfCards(counts, count), index + 1)
    assert.equal(cardsAtLevel(counts, levelOfCards(counts, count)), count)
  }
  assert.equal(levelOfCards(counts, 99), 1)
})

test("the round rules grow with the number of pairs", () => {
  const shares = { cleanShare: AppConfig.memory.cleanShare, struggleShare: AppConfig.memory.struggleShare }
  const small = memoryRoundRules(6, shares)
  const big = memoryRoundRules(16, shares)
  assert.deepEqual(small, { cleanMistakes: 3, struggleMistakes: 8 })
  assert.ok(big.cleanMistakes > small.cleanMistakes)
  assert.ok(big.struggleMistakes > big.cleanMistakes)
})

test("mistakes are the moves beyond one per pair", () => {
  const game = dealMemory(["a", "b", "c"], 6, 1, seededRandom(3))
  assert.equal(memoryMistakes(game), -3)
  const first = flipCard(game, 0).game
  const second = flipCard(
    first,
    game.faces.findIndex((face, index) => index > 0 && face !== game.faces[0])
  ).game
  assert.equal(second.moves, 1)
  assert.equal(memoryMistakes({ ...second, moves: 5 }), 2)
})
