import assert from "node:assert/strict"
import { test } from "bun:test"
import { findPicture } from "../src/catalog/pictures.ts"
import { MysteryPictures } from "../src/constants/mystery-picture.ts"
import { pickChoices, pickMystery, revealsBeforeGuess } from "../src/engine/mystery-picture.ts"
import { seededRandom } from "../src/engine/random.ts"

const pool = ["cat", "dog", "cow", "pig", "owl"]

test("the choices hold the answer and two different pictures", () => {
  for (let seed = 0; seed < 50; seed++) {
    const choices = pickChoices("cow", pool, seededRandom(seed), 3)
    assert.equal(choices.length, 3)
    assert.ok(choices.includes("cow"))
    assert.equal(new Set(choices).size, 3)
  }
  const positions = new Set(
    Array.from({ length: 30 }, (_, seed) => pickChoices("cow", pool, seededRandom(seed), 3).indexOf("cow"))
  )
  assert.equal(positions.size, 3)
})

test("a small pool gives fewer choices, never repeats", () => {
  assert.deepEqual([...pickChoices("cat", ["cat", "dog"], seededRandom(1), 3)].sort(), ["cat", "dog"])
})

test("a new mystery avoids the recent ones", () => {
  for (let seed = 0; seed < 30; seed++) {
    const id = pickMystery(pool, ["cat", "dog", "cow"], seededRandom(seed))
    assert.ok(id === "pig" || id === "owl")
  }
  assert.notEqual(pickMystery(pool, pool, seededRandom(5)), "owl")
})

test("choices show after a few reveals, never more than there are pieces", () => {
  const options = { minReveals: 4, share: 0.25 }
  assert.equal(revealsBeforeGuess(40, options), 10)
  assert.equal(revealsBeforeGuess(8, options), 4)
  assert.equal(revealsBeforeGuess(3, options), 3)
})

test("every mystery picture has an example to reveal", () => {
  for (const id of MysteryPictures) {
    assert.ok(findPicture(id)?.example, id)
  }
})
