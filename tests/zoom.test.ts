import assert from "node:assert/strict"
import { test } from "bun:test"
import { IDENTITY, MAX_SCALE, clampView, pinch, zoomAt } from "../src/engine/zoom.ts"

const board = 400

test("zooming keeps the point under the fingers in place", () => {
  const focus = { x: 120, y: 80 }
  const view = zoomAt(IDENTITY, focus, 2, board)
  assert.equal((focus.x - view.x) / view.scale, focus.x)
  assert.equal((focus.y - view.y) / view.scale, focus.y)
})

test("the picture always covers the board", () => {
  const view = clampView({ scale: 2, x: 50, y: -900 }, board)
  assert.equal(view.x, 0)
  assert.equal(view.y, board - board * 2)
})

test("pinching never zooms past the limit", () => {
  const view = pinch({ view: IDENTITY, mid: { x: 200, y: 200 }, distance: 10 }, { x: 200, y: 200 }, 1000, board)
  assert.equal(view.scale, MAX_SCALE)
})
