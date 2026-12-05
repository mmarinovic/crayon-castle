import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  approach,
  cardOutline,
  CardShapes,
  cardToLab,
  labToCard,
  omegaFor,
  rotate,
  splatPushes,
  streak,
  travelled
} from "../src/engine/spin-art.ts"
import { pointInPolygon } from "../src/engine/geometry.ts"
import { near } from "./helpers.ts"

const base = { fling: 1, drag: 0, duration: 1, steps: 40, width: 10, limit: 1000 }

test("card and lab coordinates turn into each other", () => {
  const point = { x: 30, y: -12 }
  const back = cardToLab(labToCard(point, 1.3), 1.3)
  near(back.x, point.x, 1e-9)
  near(back.y, point.y, 1e-9)
  const quarter = rotate({ x: 1, y: 0 }, Math.PI / 2)
  near(quarter.x, 0, 1e-9)
  near(quarter.y, 1, 1e-9)
})

test("a drop on a still card stays where it landed", () => {
  assert.deepEqual(streak({ x: 40, y: 0 }, { ...base, omega: 0 }), [{ x: 40, y: 0, width: 10 }])
})

test("paint flies outward on a spinning card", () => {
  const path = streak({ x: 40, y: 0 }, { ...base, omega: 2 })
  const radii = path.map((point) => Math.hypot(point.x, point.y))
  for (let index = 1; index < radii.length; index++) {
    assert.ok((radii[index] ?? 0) >= (radii[index - 1] ?? 0) - 1e-9)
  }
  assert.ok((radii.at(-1) ?? 0) > 60)
})

test("the streak is a straight line in the room, so it curls backwards on the card", () => {
  const omega = 2
  const path = streak({ x: 40, y: 0 }, { ...base, omega, steps: 10 })
  path.forEach((point, index) => {
    const lab = cardToLab(point, omega * (index / 10))
    near(lab.x, 40, 1e-9)
    near(lab.y, 40 * omega * (index / 10), 1e-9)
  })
  const end = path.at(-1)
  assert.ok(end)
  assert.ok(Math.atan2(end.y, end.x) < 0)
})

test("drag shortens the streak", () => {
  const free = streak({ x: 40, y: 0 }, { ...base, omega: 2 }).at(-1)
  const sticky = streak({ x: 40, y: 0 }, { ...base, omega: 2, drag: 4 }).at(-1)
  assert.ok(free && sticky)
  assert.ok(Math.hypot(sticky.x, sticky.y) < Math.hypot(free.x, free.y))
  near(travelled(0, 2), 2, 1e-9)
  assert.ok(travelled(4, 2) < 0.25)
})

test("paint stops at the edge of the turntable and the streak tapers", () => {
  const path = streak({ x: 40, y: 0 }, { ...base, omega: 6, limit: 100 })
  for (const point of path) {
    assert.ok(Math.hypot(point.x, point.y) <= 100 + 1e-9)
  }
  assert.ok((path.at(-1)?.width ?? 10) < 10)
})

test("speeds map to turning rates", () => {
  assert.equal(omegaFor("stop", 2, 6), 0)
  assert.equal(omegaFor("slow", 2, 6), 2)
  assert.equal(omegaFor("fast", 2, 6), 6)
  near(approach(0, 10, 3, 100), 10, 1e-6)
  assert.equal(approach(4, 10, 3, 0), 4)
})

test("a splat flings paint in every direction", () => {
  const pushes = splatPushes(8, 50, 7)
  assert.equal(pushes.length, 8)
  const angles = pushes.map((push) => Math.atan2(push.y, push.x))
  assert.ok(Math.max(...angles) - Math.min(...angles) > Math.PI)
  assert.deepEqual(splatPushes(8, 50, 7), pushes)
})

test("every card shape fits the turntable and holds its center", () => {
  for (const shape of CardShapes) {
    const outline = cardOutline(shape, 100)
    assert.ok(outline.length > 20, shape)
    for (const point of outline) {
      assert.ok(Math.hypot(point.x, point.y) <= 100.5, shape)
    }
    assert.ok(pointInPolygon({ x: 0, y: 0 }, outline), shape)
    assert.ok(!pointInPolygon({ x: 99, y: 99 }, outline), shape)
  }
})
