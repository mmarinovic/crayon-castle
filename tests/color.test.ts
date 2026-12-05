import assert from "node:assert/strict"
import { test } from "bun:test"
import { asHexColor, hexToRgb, hexToRgba, inkToRgba, rgbToHex, TRANSPARENT } from "../src/engine/color.ts"

test("a #rrggbb colour becomes opaque rgba in either case", () => {
  assert.deepEqual(hexToRgba("#1e88e5"), { r: 30, g: 136, b: 229, a: 255 })
  assert.deepEqual(hexToRgba("#1E88E5"), { r: 30, g: 136, b: 229, a: 255 })
  assert.deepEqual(hexToRgba("#000000"), { r: 0, g: 0, b: 0, a: 255 })
  assert.deepEqual(hexToRgba("#ffffff"), { r: 255, g: 255, b: 255, a: 255 })
})

test("anything but a #rrggbb colour is refused", () => {
  for (const bad of ["#fff", "1e88e5", "#1e88e5ff", "#gggggg", "", "red"]) {
    assert.throws(() => hexToRgba(bad), Error, bad)
  }
})

test("the eraser is transparent and any other ink is its colour", () => {
  assert.deepEqual(inkToRgba("eraser"), TRANSPARENT)
  assert.equal(TRANSPARENT.a, 0)
  assert.deepEqual(inkToRgba("#43a047"), { r: 67, g: 160, b: 71, a: 255 })
})

test("a typed colour is accepted only as six hex digits and comes back lower case", () => {
  assert.equal(asHexColor("#43A047"), "#43a047")
  assert.equal(asHexColor("#43a047"), "#43a047")
  assert.equal(asHexColor("#43a04"), null)
  assert.equal(asHexColor("43a047"), null)
  assert.equal(asHexColor("#43a047 "), null)
})

test("hex colors turn into channels and back", () => {
  assert.deepEqual(hexToRgb("#1e88e5"), { r: 30, g: 136, b: 229 })
  assert.deepEqual(hexToRgb("#1E88E5"), { r: 30, g: 136, b: 229 })
  assert.equal(rgbToHex({ r: 30, g: 136, b: 229 }), "#1e88e5")
  assert.equal(rgbToHex({ r: 29.6, g: -4, b: 300 }), "#1e00ff")
  assert.equal(rgbToHex(hexToRgb("#43a047")), "#43a047")
})
