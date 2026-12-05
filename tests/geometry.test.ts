import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  clamp,
  distance,
  heartCurve,
  heartPolygon,
  pathLength,
  pointInPolygon,
  polygonArea,
  signedArea,
  starPolygon
} from "../src/engine/geometry.ts"

const square = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 }
]

test("distances and path lengths add up the straight pieces", () => {
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5)
  assert.equal(pathLength(square), 12)
  assert.equal(pathLength([]), 0)
})

test("a square has its area with a sign for its winding", () => {
  assert.equal(signedArea(square), 16)
  assert.equal(signedArea([...square].reverse()), -16)
  assert.equal(polygonArea([...square].reverse()), 16)
})

test("points inside and outside a polygon are told apart", () => {
  assert.ok(pointInPolygon({ x: 2, y: 2 }, square))
  assert.ok(!pointInPolygon({ x: 5, y: 2 }, square))
})

test("a star starts at the top and alternates outer and inner points", () => {
  const star = starPolygon({ x: 10, y: 10 }, 8, 3)
  assert.equal(star.length, 10)
  assert.ok(Math.abs(star[0]!.x - 10) < 1e-9 && Math.abs(star[0]!.y - 2) < 1e-9)
  assert.ok(Math.abs(distance({ x: 10, y: 10 }, star[1]!) - 3) < 1e-9)
  assert.ok(pointInPolygon({ x: 10, y: 10 }, star))
})

test("a heart is drawn around its center with its dip at the top", () => {
  assert.deepEqual(heartCurve(0), { x: 0, y: 5 })
  const heart = heartPolygon({ x: 0, y: 0 }, 16)
  assert.equal(heart.length, 40)
  assert.ok(pointInPolygon({ x: 0, y: 0 }, heart))
})

test("clamp keeps a value between its bounds", () => {
  assert.equal(clamp(5, 0, 10), 5)
  assert.equal(clamp(-2, 0, 10), 0)
  assert.equal(clamp(12, 0, 10), 10)
  assert.equal(clamp(0.5, 0, 1), 0.5)
})
