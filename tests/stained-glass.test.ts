import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  addLeadLine,
  archPolygon,
  carryFills,
  centroid,
  clampToBox,
  filledCount,
  jewelTone,
  lightness,
  lightPatch,
  paintPane,
  projectLight,
  rect,
  saturation,
  splitPolygon,
  sunAlong,
  sunPoint,
  topPaneAt,
  WindowDesigns,
  windowPanes
} from "../src/engine/stained-glass.ts"
import type { LightSetup } from "../src/engine/stained-glass.ts"
import { pointInPolygon, polygonArea } from "../src/engine/geometry.ts"

const size = { width: 440, height: 580 }
const square = rect(0, 0, 100, 100)

const setup: LightSetup = {
  floorY: 800,
  centerX: 400,
  minElevation: 0.35,
  maxElevation: 1.15,
  depth: 230,
  falloff: 600,
  spread: 0.5,
  shear: 160
}

test("point in polygon tells inside from outside", () => {
  assert.equal(pointInPolygon({ x: 50, y: 50 }, square), true)
  assert.equal(pointInPolygon({ x: 150, y: 50 }, square), false)
  assert.equal(pointInPolygon({ x: -1, y: 50 }, square), false)
  const arch = archPolygon(size)
  assert.equal(pointInPolygon({ x: 220, y: 20 }, arch), true)
  assert.equal(pointInPolygon({ x: 10, y: 10 }, arch), false)
})

test("splitting a square across the middle gives two halves", () => {
  const [left, right] = splitPolygon(square, { a: { x: 50, y: -10 }, b: { x: 50, y: 110 } })
  assert.equal(polygonArea(left), 5000)
  assert.equal(polygonArea(right), 5000)
})

test("a line that misses the polygon leaves it whole", () => {
  const [left, right] = splitPolygon(square, { a: { x: 150, y: 0 }, b: { x: 150, y: 100 } })
  assert.equal(Math.max(polygonArea(left), polygonArea(right)), 10_000)
  assert.equal(Math.min(left.length, right.length), 0)
})

test("a lead line splits only the panes it touches and keeps the area", () => {
  const panes = [rect(0, 0, 100, 100), rect(100, 0, 100, 100)]
  const split = addLeadLine(panes, { a: { x: 20, y: 50 }, b: { x: 80, y: 50 } }, 10)
  assert.equal(split.length, 3)
  const total = split.reduce((sum, pane) => sum + polygonArea(pane), 0)
  assert.equal(total, 20_000)
})

test("lead lines that would make slivers are ignored", () => {
  const split = addLeadLine([square], { a: { x: 1, y: 0 }, b: { x: 1, y: 100 } }, 500)
  assert.equal(split.length, 1)
})

test("new panes keep the color of the pane they came from", () => {
  const before = [rect(0, 0, 100, 100), rect(100, 0, 100, 100)]
  const after = addLeadLine(before, { a: { x: 50, y: -5 }, b: { x: 50, y: 105 } }, 10)
  const fills = carryFills(before, ["#ff0000", "#00ff00"], after)
  assert.deepEqual(
    fills.slice().sort((one, other) => String(one).localeCompare(String(other))),
    ["#00ff00", "#ff0000", "#ff0000"]
  )
})

test("the top pane wins a tap", () => {
  const panes = [square, rect(25, 25, 50, 50)]
  assert.equal(topPaneAt(panes, { x: 50, y: 50 }), 1)
  assert.equal(topPaneAt(panes, { x: 5, y: 5 }), 0)
  assert.equal(topPaneAt(panes, { x: 500, y: 5 }), -1)
})

test("every window design has many tappable panes inside the arch", () => {
  const arch = archPolygon(size)
  for (const design of WindowDesigns) {
    const panes = windowPanes(design, size)
    assert.ok(panes.length >= (design === "custom" ? 1 : 8), design)
    for (const pane of panes) {
      assert.ok(polygonArea(pane) > 0, design)
    }
    const visible = new Set<number>()
    for (let y = 2; y < size.height; y += 6) {
      for (let x = 2; x < size.width; x += 6) {
        if (pointInPolygon({ x, y }, arch)) {
          visible.add(topPaneAt(panes, { x, y }))
        }
      }
    }
    assert.ok(!visible.has(-1), `${design} has a gap`)
    assert.ok(visible.size >= panes.length * 0.8, `${design} hides too many panes`)
  }
})

test("custom windows split with lead lines", () => {
  const panes = windowPanes("custom", size, [
    { a: { x: 0, y: 300 }, b: { x: 440, y: 300 } },
    { a: { x: 220, y: 0 }, b: { x: 220, y: 580 } }
  ])
  assert.equal(panes.length, 4)
  const total = panes.reduce((sum, pane) => sum + polygonArea(pane), 0)
  assert.ok(Math.abs(total - polygonArea(archPolygon(size))) < 1e-6)
})

test("light lands on the floor and a higher sun casts shorter patches", () => {
  const top = { x: 400, y: 200 }
  const morning = projectLight(top, 0.05, setup)
  const noon = projectLight(top, 0.5, setup)
  assert.ok(morning.y >= setup.floorY && noon.y >= setup.floorY)
  assert.ok(noon.y < morning.y)
  assert.ok(noon.y <= setup.floorY + setup.depth)
})

test("light moves away from the sun", () => {
  const point = { x: 400, y: 400 }
  assert.ok(projectLight(point, 0.1, setup).x > point.x)
  assert.ok(projectLight(point, 0.9, setup).x < point.x)
  assert.ok(Math.abs(projectLight(point, 0.5, setup).x - point.x) < 1e-9)
})

test("a light patch has one point for each corner of its pane", () => {
  const patch = lightPatch(rect(300, 300, 50, 50), 0.3, setup)
  assert.equal(patch.length, 4)
  const middle = centroid(patch)
  assert.ok(middle.y > setup.floorY)
})

test("the sun follows its arc and back", () => {
  const path = { left: 70, right: 730, low: 130, high: 50 }
  assert.deepEqual(sunPoint(0, path), { x: 70, y: 130 })
  assert.ok(Math.abs(sunPoint(0.5, path).y - 50) < 1e-9)
  assert.equal(sunAlong(400, path), 0.5)
  assert.equal(sunAlong(-50, path), 0)
  assert.equal(sunAlong(5000, path), 1)
})

test("jewel tones are deeper and richer than the crayon", () => {
  for (const crayon of ["#E53935", "#43A047", "#1E88E5", "#FDD835", "#8E24AA"]) {
    const jewel = jewelTone(crayon)
    assert.match(jewel, /^#[0-9a-f]{6}$/)
    assert.ok(lightness(jewel) <= lightness(crayon) + 1e-9)
    assert.ok(saturation(jewel) >= saturation(crayon) - 1e-9)
  }
})

test("painting a pane fills it and says when the last pane is done", () => {
  assert.equal(filledCount([null, "#f00", null]), 1)
  assert.deepEqual(paintPane([null, null], 2, 0, "#f00"), { fills: ["#f00", null], complete: false })
  assert.deepEqual(paintPane(["#f00", null], 2, 1, "#0f0"), { fills: ["#f00", "#0f0"], complete: true })
  assert.deepEqual(paintPane(["#f00", "#0f0"], 2, 1, "#00f"), { fills: ["#f00", "#00f"], complete: false })
})

test("painting outside the panes or with the same glass changes nothing", () => {
  assert.equal(paintPane([null, null], 2, -1, "#f00"), null)
  assert.equal(paintPane(["#f00", null], 2, 0, "#f00"), null)
})

test("a lead end stays a little way around the window", () => {
  const size = { width: 100, height: 200 }
  assert.deepEqual(clampToBox({ x: -50, y: 300 }, size, 10), { x: -10, y: 210 })
  assert.deepEqual(clampToBox({ x: 40, y: 50 }, size, 10), { x: 40, y: 50 })
})
