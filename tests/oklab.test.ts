import assert from "node:assert/strict"
import { test } from "bun:test"
import { fromOklab, hexOfLinear, lerpOklab, linearOf, mixOklab, oklabDistance, toOklab } from "../src/engine/oklab.ts"

test("hex colors survive a trip through OKLab and linear light", () => {
  for (const hex of ["#000000", "#ffffff", "#e53935", "#1e88e5", "#fdd835", "#2a2350"]) {
    assert.equal(fromOklab(toOklab(hex)), hex)
    assert.equal(hexOfLinear(linearOf(hex)), hex)
  }
})

test("white is fully light and black has no lightness", () => {
  assert.ok(Math.abs(toOklab("#ffffff").l - 1) < 1e-3)
  assert.ok(Math.abs(toOklab("#000000").l) < 1e-9)
})

test("mixing walks from one color to the other and clamps the amount", () => {
  assert.equal(mixOklab("#e53935", "#1e88e5", 0), "#e53935")
  assert.equal(mixOklab("#e53935", "#1e88e5", 1), "#1e88e5")
  assert.equal(mixOklab("#e53935", "#1e88e5", 2), "#1e88e5")
  const half = lerpOklab(toOklab("#000000"), toOklab("#ffffff"), 0.5)
  assert.ok(half.l > 0.49 && half.l < 0.51)
  assert.equal(oklabDistance("#123456", "#123456"), 0)
})
