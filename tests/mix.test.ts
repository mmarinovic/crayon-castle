import assert from "node:assert/strict"
import { test } from "bun:test"
import { MaxPaintDrops, PaintCorners } from "../src/constants/palette.ts"
import { hexToRgb } from "../src/engine/color.ts"
import { addDrop, mixPaint, NoDrops } from "../src/engine/mix.ts"
import type { Drops } from "../src/engine/mix.ts"

const rgb = (hex: string | null) => {
  assert.ok(hex)
  const { r, g, b } = hexToRgb(hex)
  return [r, g, b]
}
const sum = (hex: string | null) => rgb(hex).reduce((a, b) => a + b, 0)
const drops = (change: Partial<Drops>): Drops => ({ ...NoDrops, ...change })

test("an empty pot has no color", () => {
  assert.equal(mixPaint(NoDrops, PaintCorners), null)
})

test("one paint on its own keeps its own color", () => {
  assert.equal(mixPaint(drops({ red: 1 }), PaintCorners), PaintCorners.red.toLowerCase())
  assert.equal(mixPaint(drops({ blue: 3 }), PaintCorners), PaintCorners.blue.toLowerCase())
})

test("yellow and blue make green", () => {
  const [r, g, b] = rgb(mixPaint(drops({ yellow: 1, blue: 1 }), PaintCorners))
  assert.ok(g! > r! && g! > b!)
})

test("red and yellow make orange, and red and blue make purple", () => {
  const [r1, g1, b1] = rgb(mixPaint(drops({ red: 1, yellow: 1 }), PaintCorners))
  assert.ok(r1! > g1! && g1! > b1!)
  const [r2, g2, b2] = rgb(mixPaint(drops({ red: 1, blue: 1 }), PaintCorners))
  assert.ok(r2! > g2! && b2! > g2!)
})

test("more of one paint pulls the mix toward it", () => {
  const even = rgb(mixPaint(drops({ yellow: 1, blue: 1 }), PaintCorners))
  const yellowish = rgb(mixPaint(drops({ yellow: 3, blue: 1 }), PaintCorners))
  assert.ok(yellowish[0]! > even[0]!)
})

test("white lightens and black darkens", () => {
  const red = sum(mixPaint(drops({ red: 1 }), PaintCorners))
  assert.ok(sum(mixPaint(drops({ red: 1, white: 2 }), PaintCorners)) > red)
  assert.ok(sum(mixPaint(drops({ red: 1, black: 1 }), PaintCorners)) < red)
})

test("white and black alone make grey", () => {
  const [r, g, b] = rgb(mixPaint(drops({ white: 1, black: 1 }), PaintCorners))
  assert.ok(r! > 100 && r! < 170 && Math.abs(r! - g!) < 12 && Math.abs(g! - b!) < 12)
})

test("the pot holds a limited number of drops", () => {
  let pot = NoDrops
  for (let i = 0; i < MaxPaintDrops + 5; i++) {
    pot = addDrop(pot, "red", MaxPaintDrops)
  }
  assert.equal(pot.red, MaxPaintDrops)
})
