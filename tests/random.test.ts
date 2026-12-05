import assert from "node:assert/strict"
import { test } from "bun:test"
import { seeded } from "../src/engine/freeze-paint.ts"
import { SeedSpan, nextSeed, randomInt, seededRandom, shuffle } from "../src/engine/random.ts"

test("a seed always gives the same numbers", () => {
  const random = seededRandom(42)
  assert.deepEqual(
    Array.from({ length: 5 }, () => random()),
    [0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423]
  )
  const one = seededRandom(1)
  assert.deepEqual(
    Array.from({ length: 3 }, () => one()),
    [0.6270739405881613, 0.002735721180215478, 0.5274470399599522]
  )
})

test("seeded numbers stay in range and different seeds differ", () => {
  const first = Array.from({ length: 20 }, seededRandom(42))
  assert.ok(first.every((value) => value >= 0 && value < 1))
  assert.notDeepEqual(first, Array.from({ length: 20 }, seededRandom(43)))
})

test("shuffling with a seed always gives the same order", () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5, 6, 7, 8], seededRandom(7)), [5, 7, 2, 3, 4, 6, 8, 1])
})

test("a shuffle keeps every item and moves some", () => {
  const items = Array.from({ length: 30 }, (_, index) => index)
  const mixed = shuffle(items, seededRandom(1))
  assert.deepEqual(
    [...mixed].sort((x, y) => x - y),
    items
  )
  assert.notDeepEqual(mixed, items)
})

test("random whole numbers stay inside their range", () => {
  const random = seededRandom(3)
  for (let index = 0; index < 200; index++) {
    const value = randomInt(random, 2, 5)
    assert.ok(value >= 2 && value <= 5 && Number.isInteger(value))
  }
})

test("freeze paint's seeded source starts zero like one and repeats in range", () => {
  assert.equal(seeded(0)(), seededRandom(1)())
  const a = seeded(5)
  const b = seeded(5)
  for (let index = 0; index < 20; index++) {
    const value = a()
    assert.equal(value, b())
    assert.ok(value >= 0 && value < 1)
  }
})

test("the next seed is fixed by the last one, stays in range and doesn't come back soon", () => {
  assert.equal(nextSeed(42), nextSeed(42))
  const chain = Array.from({ length: 1000 }).reduce<Array<number>>(
    (seeds) => [...seeds, nextSeed(seeds.at(-1) ?? 0)],
    []
  )
  assert.ok(chain.every((seed) => Number.isInteger(seed) && seed >= 0 && seed < SeedSpan))
  assert.equal(new Set(chain).size, chain.length)
})
