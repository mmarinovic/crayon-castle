import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  copyField,
  dab,
  emptyField,
  fieldPixels,
  fieldSize,
  isWet,
  makeField,
  paperGrain,
  pigmentOf,
  restoreField,
  stepField,
  totalPigment
} from "../src/engine/watercolor.ts"
import { near } from "./helpers.ts"

const rules = { spread: 60, edge: 16, deposit: 0.45, dryMs: 2000, creep: 0.55, creepRate: 14, rimDrying: 0 }
const tint = { r: 0, g: 0, b: 0, alpha: 0, granulation: 0 }

const run = (field: ReturnType<typeof makeField>, seconds: number) => {
  let wet = true
  for (let step = 0; step < Math.round(seconds * 240) && wet; step++) {
    wet = stepField(field, 1 / 240, rules)
  }
  return wet
}

const colorAt = (field: ReturnType<typeof makeField>, x: number, y: number) => {
  const pixels = new Uint8ClampedArray(field.cols * field.rows * 4)
  fieldPixels(field, pixels, tint)
  const at = (y * field.cols + x) * 4
  return [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0] as const
}

test("the grid keeps the paper's shape", () => {
  assert.deepEqual(fieldSize(1000, 500, 200), { cols: 200, rows: 100 })
  assert.deepEqual(fieldSize(400, 800, 200), { cols: 100, rows: 200 })
})

test("white paint adds no color and darker paint adds more", () => {
  assert.ok(pigmentOf("#ffffff", 1).every((density) => Math.abs(density) < 1e-9))
  const red = pigmentOf("#ff0000", 1)
  near(red[0], 0)
  assert.ok(red[1] > 2 && red[2] > 2)
})

test("paint on wet paper spreads through the wet part and stops at dry paper", () => {
  const field = makeField(60, 20)
  dab(field, { x: 20, y: 10 }, 12, 1, null, 0, 5)
  dab(field, { x: 20, y: 10 }, 3, 1, pigmentOf("#1e88e5", 1), 1, 5)
  const before = totalPigment(field)
  run(field, 0.5)
  assert.ok(colorAt(field, 29, 10)[0] < 250)
  assert.equal(colorAt(field, 50, 10)[0], 255)
  near(totalPigment(field), before, before * 0.01)
})

test("paint on dry paper stays where it was put", () => {
  const field = makeField(40, 20)
  dab(field, { x: 10, y: 10 }, 3, 0.5, pigmentOf("#e53935", 1), 1, 5)
  run(field, 1)
  assert.equal(colorAt(field, 20, 10)[1], 255)
  assert.ok(colorAt(field, 10, 10)[1] < 200)
})

test("wet paper dries after a few seconds and the color stays", () => {
  const field = makeField(30, 30)
  dab(field, { x: 15, y: 15 }, 8, 1, pigmentOf("#43a047", 1), 1, 5)
  assert.equal(isWet(field), true)
  assert.equal(run(field, 3), false)
  assert.equal(isWet(field), false)
  assert.ok(field.wet.every((value) => value < 1e-6))
  assert.ok(colorAt(field, 15, 15)[0] < 200)
})

test("blue and yellow mix into green where they meet", () => {
  const field = makeField(10, 10)
  dab(field, { x: 5, y: 5 }, 2, 1, pigmentOf("#1e88e5", 1), 1, 6)
  dab(field, { x: 5, y: 5 }, 2, 1, pigmentOf("#fdd835", 1), 1, 6)
  const [r, g, b] = colorAt(field, 5, 5)
  assert.ok(g > r && g > b)
})

test("undo snapshots bring the paper back and a fresh sheet is empty", () => {
  const field = makeField(20, 20)
  const blank = copyField(field)
  dab(field, { x: 10, y: 10 }, 4, 1, pigmentOf("#8e24aa", 1), 1, 5)
  restoreField(field, blank)
  assert.equal(totalPigment(field), 0)
  dab(field, { x: 10, y: 10 }, 4, 1, pigmentOf("#8e24aa", 1), 1, 5)
  emptyField(field)
  assert.equal(totalPigment(field), 0)
  assert.equal(isWet(field), false)
})

test("a dried stroke is darker at its edge than in its middle", () => {
  const field = makeField(40, 40)
  dab(field, { x: 20, y: 20 }, 10, 0.6, pigmentOf("#1e88e5", 1), 0.6, 5)
  run(field, 4)
  const middle = colorAt(field, 20, 20)[0]
  const edges = [11, 12, 13].map((x) => colorAt(field, x, 20)[0])
  assert.ok(Math.min(...edges) < middle - 10)
})

test("clean water pushes wet paint out into a bloom", () => {
  const field = makeField(40, 40)
  dab(field, { x: 20, y: 20 }, 10, 0.6, pigmentOf("#e53935", 1), 0.6, 5)
  const before = colorAt(field, 20, 20)[1]
  dab(field, { x: 20, y: 20 }, 6, 1, null, 0, 5, { ragged: 0, bloom: 0.5, lift: 0 })
  assert.ok(colorAt(field, 20, 20)[1] > before + 20)
  assert.ok(colorAt(field, 25, 20)[1] < before)
})

test("very wet paint creeps a little past where it was put", () => {
  const field = makeField(40, 40)
  dab(field, { x: 20, y: 20 }, 5, 1, pigmentOf("#43a047", 1), 1, 5)
  assert.equal(colorAt(field, 25, 20)[0], 255)
  run(field, 3)
  assert.ok(colorAt(field, 25, 20)[0] < 255)
})

test("the same seed gives the same paper grain", () => {
  assert.deepEqual(paperGrain(12, 8, 4), paperGrain(12, 8, 4))
  assert.notDeepEqual(paperGrain(12, 8, 4), paperGrain(12, 8, 5))
  assert.ok(paperGrain(12, 8, 4).every((value) => value >= 0 && value <= 1))
})
