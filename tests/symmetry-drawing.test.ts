import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  coverageOf,
  kaleidoscopeTransforms,
  mirrorLines,
  mirrorTransforms,
  pointsAlong,
  rainbowHue,
  scratchAlong,
  scratchAt,
  scratchGrid,
  sliceAngles,
  SliceCounts,
  symmetricPoints
} from "../src/engine/symmetry-drawing.ts"
import type { Point } from "../src/engine/geometry.ts"
import { distance } from "../src/engine/geometry.ts"

const center: Point = { x: 100, y: 100 }

const close = (actual: Point, expected: Point) =>
  assert.ok(distance(actual, expected) < 1e-9, `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`)

const contains = (points: ReadonlyArray<Point>, expected: Point) =>
  assert.ok(
    points.some((point) => distance(point, expected) < 1e-9),
    `${JSON.stringify(expected)} missing from ${JSON.stringify(points)}`
  )

test("left and right mirroring copies a point across the vertical line", () => {
  const points = symmetricPoints({ x: 40, y: 70 }, center, mirrorTransforms("sides"))
  assert.equal(points.length, 2)
  close(points[0] ?? center, { x: 40, y: 70 })
  close(points[1] ?? center, { x: 160, y: 70 })
})

test("up and down mirroring copies a point across the horizontal line", () => {
  const points = symmetricPoints({ x: 40, y: 70 }, center, mirrorTransforms("updown"))
  assert.equal(points.length, 2)
  contains(points, { x: 40, y: 130 })
})

test("four-way mirroring reaches every quarter", () => {
  const points = symmetricPoints({ x: 40, y: 70 }, center, mirrorTransforms("four"))
  assert.equal(points.length, 4)
  for (const expected of [
    { x: 40, y: 70 },
    { x: 160, y: 70 },
    { x: 40, y: 130 },
    { x: 160, y: 130 }
  ]) {
    contains(points, expected)
  }
})

test("each mirror setting has its own guide lines", () => {
  assert.deepEqual(mirrorLines("sides"), ["vertical"])
  assert.deepEqual(mirrorLines("updown"), ["horizontal"])
  assert.deepEqual(mirrorLines("four"), ["vertical", "horizontal"])
})

test("a kaleidoscope repeats a point twice per slice, all at the same distance from the center", () => {
  for (const slices of SliceCounts) {
    const point = { x: 150, y: 120 }
    const points = symmetricPoints(point, center, kaleidoscopeTransforms(slices))
    assert.equal(points.length, slices * 2)
    for (const copy of points) {
      assert.ok(Math.abs(distance(copy, center) - distance(point, center)) < 1e-9)
    }
    contains(points, point)
    contains(points, { x: 150, y: 80 })
  }
})

test("a kaleidoscope with four slices also turns a point by a quarter", () => {
  const points = symmetricPoints({ x: 150, y: 120 }, center, kaleidoscopeTransforms(4))
  contains(points, { x: 80, y: 150 })
  contains(points, { x: 50, y: 80 })
})

test("slice guides are spread evenly around the circle", () => {
  const angles = sliceAngles(6)
  assert.equal(angles.length, 6)
  assert.equal(angles[0], 0)
  assert.ok(Math.abs((angles[1] ?? 0) - Math.PI / 3) < 1e-9)
})

test("the rainbow hue walks around the color wheel along the stroke", () => {
  assert.equal(rainbowHue(0, 200), 0)
  assert.equal(rainbowHue(100, 200), 180)
  assert.equal(rainbowHue(200, 200), 0)
  assert.equal(rainbowHue(50, 200, 300), 30)
  assert.ok(rainbowHue(-10, 200) >= 0)
})

test("points along a segment are evenly spaced and end at the target", () => {
  const points = pointsAlong({ x: 0, y: 0 }, { x: 10, y: 0 }, 2)
  assert.equal(points.length, 5)
  close(points[4] ?? center, { x: 10, y: 0 })
  assert.equal(pointsAlong({ x: 3, y: 3 }, { x: 3, y: 3 }, 2).length, 1)
})

test("scratching marks the cells under the tip once", () => {
  const grid = scratchGrid(10)
  const first = scratchAt(grid, { x: 50, y: 50 }, 15, 100)
  assert.ok(first > 0)
  assert.equal(scratchAt(grid, { x: 50, y: 50 }, 15, 100), 0)
  assert.ok(coverageOf(grid) > 0 && coverageOf(grid) < 0.2)
})

test("scratching across the whole card uncovers it all", () => {
  const grid = scratchGrid(8)
  for (let y = 0; y <= 100; y += 10) {
    scratchAlong(grid, { x: 0, y }, { x: 100, y }, 12, 100)
  }
  assert.equal(coverageOf(grid), 1)
})

test("an empty grid has no coverage", () => {
  assert.equal(coverageOf(scratchGrid(0)), 0)
  assert.equal(coverageOf(scratchGrid(5)), 0)
})
