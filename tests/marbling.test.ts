import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  applyDrop,
  applyTines,
  circlePolygon,
  distanceToSegment,
  dropDisplace,
  growRadius,
  pickColor,
  radiusForHold,
  rakeTines,
  refine,
  tineDisplace
} from "../src/engine/marbling.ts"
import { polygonArea } from "../src/engine/geometry.ts"
import { near } from "./helpers.ts"

test("a drop pushes a point straight away from its center", () => {
  const moved = dropDisplace({ x: 130, y: 100 }, { x: 100, y: 100 }, 40)
  near(moved.y, 100, 1e-9)
  near(moved.x - 100, Math.sqrt(30 * 30 + 40 * 40), 1e-9)
})

test("a drop on the center of a ring grows the ring by exactly the drop's area", () => {
  const center = { x: 200, y: 200 }
  const ring = circlePolygon(center, 50, 360)
  const [grown] = applyDrop([{ color: "#000", points: ring }], center, 30)
  assert.ok(grown)
  for (const point of grown.points) {
    near(Math.hypot(point.x - center.x, point.y - center.y), Math.sqrt(50 * 50 + 30 * 30), 1e-9)
  }
})

test("a drop inside an older blot adds its own area to it", () => {
  const blot = refine(circlePolygon({ x: 200, y: 200 }, 80, 64), 2, 6000)
  const before = polygonArea(blot)
  const [after] = applyDrop([{ color: "#000", points: blot }], { x: 230, y: 180 }, 25)
  assert.ok(after)
  near(polygonArea(after.points) - before, Math.PI * 25 * 25, Math.PI * 25 * 25 * 0.02)
})

test("a drop outside a blot keeps the blot's area", () => {
  const blot = refine(circlePolygon({ x: 100, y: 100 }, 30, 64), 1, 8000)
  const before = polygonArea(blot)
  const [after] = applyDrop([{ color: "#000", points: blot }], { x: 220, y: 100 }, 40)
  assert.ok(after)
  near(polygonArea(after.points), before, before * 0.02)
})

test("growing a drop adds the missing area", () => {
  near(growRadius(30, 50), 40, 1e-9)
  assert.equal(growRadius(50, 30), 0)
})

test("a tine moves points on its path by the full drag and far points hardly at all", () => {
  const options = { strength: 1, falloff: 10 }
  const onLine = tineDisplace({ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 20, y: 0 }, options)
  near(onLine.x, 30, 1e-9)
  near(onLine.y, 0, 1e-9)
  const far = tineDisplace({ x: 10, y: 500 }, { x: 0, y: 0 }, { x: 20, y: 0 }, options)
  assert.ok(far.x - 10 < 0.5)
  near(far.y, 500, 1e-9)
})

test("a tine without motion leaves points alone", () => {
  assert.deepEqual(tineDisplace({ x: 3, y: 4 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { strength: 1, falloff: 5 }), {
    x: 3,
    y: 4
  })
})

test("distance to a segment measures to the nearest end beyond it", () => {
  near(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 3, 1e-9)
  near(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 5, 1e-9)
})

test("a rake spreads parallel tines across the drag", () => {
  const tines = rakeTines({ x: 0, y: 0 }, { x: 10, y: 0 }, 5, 20)
  assert.equal(tines.length, 5)
  assert.deepEqual(
    tines.map(([from]) => Math.round(from.y)),
    [-40, -20, 0, 20, 40]
  )
  for (const [from, to] of tines) {
    near(to.x - from.x, 10, 1e-9)
  }
  assert.deepEqual(rakeTines({ x: 1, y: 1 }, { x: 1, y: 1 }, 3, 10), [])
})

test("raking moves every blot along the drag", () => {
  const blots = [{ color: "#000", points: circlePolygon({ x: 0, y: 0 }, 5, 8) }]
  const [moved] = applyTines(blots, rakeTines({ x: -10, y: 0 }, { x: 10, y: 0 }, 1, 0), {
    strength: 1,
    falloff: 1000
  })
  assert.ok(moved)
  moved.points.forEach((point, index) => {
    assert.ok(point.x > (blots[0]?.points[index]?.x ?? 0) + 15)
  })
})

test("refine splits long edges and respects the vertex budget", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 }
  ]
  const fine = refine(square, 10, 1000)
  assert.equal(fine.length, 40)
  near(polygonArea(fine), 10_000, 1e-6)
  assert.ok(refine(square, 1, 20).length <= 20)
})

test("colors cycle through a set", () => {
  assert.equal(pickColor(["a", "b", "c"], 4, "z"), "b")
  assert.equal(pickColor([], 4, "z"), "z")
})

test("holding a drop grows it up to a limit", () => {
  assert.equal(radiusForHold(20, 80, 40, 0.5), 40)
  assert.equal(radiusForHold(20, 80, 40, 5), 80)
})
