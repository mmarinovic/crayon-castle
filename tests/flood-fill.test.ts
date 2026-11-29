import { test } from "bun:test"
import assert from "node:assert/strict"
import { buildLineLayer } from "../src/engine/line-layer.ts"
import { regionAt, REGION, TUCK } from "../src/engine/flood-fill.ts"

function splitSquare(size: number, wallX: number) {
  const px = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    const j = (y * size + wallX) * 4
    px[j] = px[j + 1] = px[j + 2] = 0
  }
  return buildLineLayer(px, size, { r: 0, g: 0, b: 0 }).layer
}

test("fill stays on its side of a line", () => {
  const layer = splitSquare(10, 5)
  const mask = regionAt(layer, 1, 1)!
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      const m = mask[y * 10 + x]
      if (x < 5) {
        assert.equal(m, REGION, `(${x},${y}) should be filled`)
      }
      if (x > 5) {
        assert.equal(m, 0, `(${x},${y}) is across the line`)
      }
    }
  }
})

test("colour tucks under the outline so no white gap shows", () => {
  const layer = splitSquare(10, 5)
  const mask = regionAt(layer, 1, 1)!
  assert.equal(mask[5], TUCK)
})

test("a tap right on a line snaps to the nearest open area", () => {
  const layer = splitSquare(10, 5)
  assert.ok(regionAt(layer, 5, 5))
})

test("a tap far from open paper does nothing", () => {
  const size = 30
  const px = new Uint8ClampedArray(size * size * 4)
  for (let i = 3; i < px.length; i += 4) {
    px[i] = 255
  }
  const layer = buildLineLayer(px, size, { r: 0, g: 0, b: 0 }).layer
  assert.equal(regionAt(layer, 15, 15, { snapRadius: 3 }), null)
})

test("colour tucked under a thin soft line never reaches the area on the other side", () => {
  const size = 12
  const px = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (const [x, grey] of [
      [4, 190],
      [5, 0],
      [6, 190]
    ] as const) {
      const j = (y * size + x) * 4
      px[j] = px[j + 1] = px[j + 2] = grey
    }
  }
  const layer = buildLineLayer(px, size, { r: 0, g: 0, b: 0 }).layer
  const left = regionAt(layer, 1, 1, { tuck: 6 })!
  for (let y = 0; y < size; y++) {
    for (let x = 6; x < size; x++) {
      assert.equal(left[y * size + x], 0, `(${x},${y}) belongs to the right side`)
    }
  }
  const right = regionAt(layer, 10, 1, { tuck: 6 })!
  assert.equal(right[1 * size + 8], REGION)
})
