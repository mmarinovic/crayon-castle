import assert from "node:assert/strict"
import { test } from "bun:test"
import { polygonArea } from "../src/engine/geometry.ts"
import { seededRandom } from "../src/engine/random.ts"
import {
  grainSpots,
  inkAfterStamp,
  roughen,
  stampLines,
  stampOutline,
  StampShapes,
  stampsAlong,
  stampTilt
} from "../src/engine/stamp-prints.ts"
import { near } from "./helpers.ts"

test("every stamp is a closed shape that fits its stamp block", () => {
  for (const shape of StampShapes) {
    const outline = stampOutline(shape)
    assert.ok(outline.length >= 10, shape)
    assert.ok(polygonArea(outline) > 0.5, shape)
    for (const point of outline) {
      assert.ok(Math.abs(point.x) <= 1.05 && Math.abs(point.y) <= 1.05, shape)
    }
  }
})

test("leaves, apples and lemons print their veins, seeds and segments", () => {
  assert.ok(stampLines("leaf").length > 4)
  assert.ok(stampLines("apple").length >= 3)
  assert.equal(stampLines("lemon").length, 9)
  assert.equal(stampLines("star").length, 0)
})

test("a rough edge wobbles only a little and is the same for the same seed", () => {
  const outline = stampOutline("circle")
  const rough = roughen(outline, seededRandom(3), 0.05)
  assert.deepEqual(rough, roughen(outline, seededRandom(3), 0.05))
  rough.forEach((point, index) => {
    const before = outline[index]
    assert.ok(before)
    const ratio = Math.hypot(point.x, point.y) / Math.hypot(before.x, before.y)
    assert.ok(ratio > 0.95 && ratio < 1.05)
  })
})

test("each stamp uses up some paint until only a pale print is left", () => {
  const rules = { inkStep: 0.2, minInk: 0.4 }
  near(inkAfterStamp(1, rules), 0.8)
  near(inkAfterStamp(0.5, rules), 0.4)
  near(inkAfterStamp(0.4, rules), 0.4)
})

test("a drier stamp leaves more bare speckles", () => {
  const wet = grainSpots(seededRandom(1), 1, 100)
  const dry = grainSpots(seededRandom(1), 0.4, 100)
  assert.ok(dry.length > wet.length)
})

test("dragging a stamp prints it at even steps along the way", () => {
  const spots = stampsAlong({ x: 0, y: 0 }, { x: 100, y: 0 }, 30)
  assert.deepEqual(
    spots.map((spot) => Math.round(spot.x)),
    [30, 60, 90]
  )
  assert.deepEqual(stampsAlong({ x: 0, y: 0 }, { x: 10, y: 0 }, 30), [])
})

test("a stamp tilts no more than allowed", () => {
  const random = seededRandom(6)
  for (let index = 0; index < 50; index++) {
    assert.ok(Math.abs(stampTilt(random, 0.3)) <= 0.3)
  }
})
