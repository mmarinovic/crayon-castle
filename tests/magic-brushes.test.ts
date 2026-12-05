import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  BrushIds,
  canvasResolution,
  curvesThrough,
  discPoint,
  easeOut,
  fireworkBurst,
  fitAspect,
  glitterSpecks,
  grainMask,
  hueAlong,
  isLiveBrush,
  middleCurve,
  ribbonStamp,
  sparkAt,
  spacingFor,
  sprayDots,
  stageResolution,
  startWalk,
  straightCurve,
  walkCurve
} from "../src/engine/magic-brushes.ts"
import type { Sample } from "../src/engine/magic-brushes.ts"
import { seededRandom } from "../src/engine/random.ts"
import { distance } from "../src/engine/geometry.ts"
import { shadeHex } from "../src/engine/color.ts"
import { near } from "./helpers.ts"

test("walking a straight line drops samples at an even spacing", () => {
  const { samples, walk } = walkCurve(startWalk(), straightCurve({ x: 0, y: 0 }, { x: 100, y: 0 }), 10)
  assert.equal(samples.length, 11)
  samples.forEach((sample, index) => {
    near(sample.x, index * 10, 1e-6)
    near(sample.distance, index * 10)
    near(sample.angle, 0)
  })
  near(walk.travelled, 100)
  near(walk.next, 110)
})

test("the spacing carries over from one curve to the next", () => {
  const first = walkCurve(startWalk(), straightCurve({ x: 0, y: 0 }, { x: 25, y: 0 }), 10)
  const second = walkCurve(first.walk, straightCurve({ x: 25, y: 0 }, { x: 50, y: 0 }), 10)
  assert.deepEqual(
    [...first.samples, ...second.samples].map((sample) => Math.round(sample.x)),
    [0, 10, 20, 30, 40, 50]
  )
})

test("a tap still leaves one sample", () => {
  const { samples } = walkCurve(startWalk(), straightCurve({ x: 5, y: 5 }, { x: 5, y: 5 }), 10)
  assert.equal(samples.length, 1)
})

test("smoothed curves join at midpoints and end on the last point", () => {
  const points = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 20, y: 10 },
    { x: 30, y: 10 }
  ]
  const curves = curvesThrough(points)
  assert.equal(curves.length, 4)
  assert.deepEqual(curves[0]?.from, { x: 0, y: 0 })
  assert.deepEqual(curves.at(-1)?.to, { x: 30, y: 10 })
  curves.slice(1).forEach((curve, index) => assert.deepEqual(curve.from, curves[index]?.to))
  assert.deepEqual(middleCurve({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 10 }).control, { x: 10, y: 0 })
})

test("samples on a curve stay evenly spaced", () => {
  const curve = middleCurve({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 })
  const { samples } = walkCurve(startWalk(), curve, 8)
  const gaps = samples.slice(1).map((sample, index) => distance(samples[index] ?? sample, sample))
  for (const gap of gaps) {
    assert.ok(gap > 7.5 && gap <= 8.01, `gap ${gap}`)
  }
})

test("the rainbow hue goes once round the wheel per period", () => {
  assert.equal(hueAlong(0, 300), 0)
  near(hueAlong(150, 300), 180)
  near(hueAlong(300, 300, 40), 40)
  near(hueAlong(75, 300, 350), 80)
})

test("particles land inside their brush", () => {
  const random = seededRandom(3)
  const center = { x: 50, y: 50 }
  for (let index = 0; index < 200; index++) {
    assert.ok(distance(discPoint(random, center, 10), center) <= 10)
  }
  const dots = sprayDots(random, center, 20, 300, 2)
  assert.equal(dots.length, 300)
  for (const dot of dots) {
    assert.ok(distance(dot, center) <= 20 + 1e-9)
    assert.ok(dot.alpha > 0 && dot.alpha <= 1)
  }
  const inner = dots.filter((dot) => distance(dot, center) < 10).length
  assert.ok(inner > 150, "spray is denser in the middle")
  const specks = glitterSpecks(random, center, 12, 50)
  for (const speck of specks) {
    assert.ok(distance(speck, center) <= 12)
    assert.ok(speck.tone >= -1 && speck.tone <= 1)
  }
})

test("ribbon stamps take turns between stars, hearts and dots", () => {
  const sample: Sample = { x: 0, y: 0, angle: 0, distance: 0 }
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((index) => ribbonStamp(index, sample, 20).shape),
    ["star", "heart", "dot", "star", "heart", "dot"]
  )
  assert.ok(ribbonStamp(0, sample, 20).size > ribbonStamp(1, sample, 20).size)
})

test("fireworks burst all the way round and end at full reach", () => {
  const sparks = fireworkBurst(seededRandom(5), 12, 100)
  assert.equal(sparks.length, 12)
  sparks.forEach((spark, index) => {
    assert.ok(spark.angle >= (index / 12) * Math.PI * 2)
    assert.ok(spark.angle < ((index + 1) / 12) * Math.PI * 2)
    assert.ok(spark.reach >= 70 && spark.reach <= 100)
  })
  const center = { x: 0, y: 0 }
  const spark = sparks[0]
  assert.ok(spark)
  assert.deepEqual(sparkAt(center, spark, 0), { x: 0, y: 0 })
  near(distance(sparkAt(center, spark, 1), center), spark.reach, spark.reach * 0.13)
  assert.equal(easeOut(1), 1)
  assert.equal(easeOut(2), 1)
})

test("grain covers about the asked share", () => {
  const mask = grainMask(seededRandom(1), 64, 64, 0.7)
  const covered = mask.reduce((total, cell) => total + cell, 0) / mask.length
  near(covered, 0.7, 0.05)
})

test("canvas resolution follows the screen but stays under the limit", () => {
  assert.deepEqual(canvasResolution(400, 300, 2, 2400), { width: 800, height: 600, scale: 2 })
  const capped = canvasResolution(1200, 900, 3, 2400)
  assert.equal(capped.width, 2400)
  assert.equal(capped.height, 1800)
  assert.equal(fitAspect(100, 1000, 0.6, 1.7), 0.6)
  assert.equal(fitAspect(1000, 100, 0.6, 1.7), 1.7)
  assert.equal(fitAspect(400, 400, 0.6, 1.7), 1)
})

test("stage resolution keeps the shape, a sharp minimum and the size limit", () => {
  assert.deepEqual(stageResolution(400, 200, 1, 800, 2048), { width: 800, height: 400, scale: 2 })
  assert.deepEqual(stageResolution(300, 600, 3, 800, 2048), { width: 900, height: 1800, scale: 3 })
  const capped = stageResolution(1000, 500, 3, 800, 2048)
  assert.equal(capped.width, 2048)
  assert.equal(capped.height, 1024)
})

test("every brush has a spacing and live brushes are the translucent ones", () => {
  for (const brush of BrushIds) {
    assert.ok(spacingFor(brush, 20) > 0)
  }
  assert.deepEqual(
    BrushIds.filter((brush) => isLiveBrush(brush)),
    ["marker", "watercolor", "neon"]
  )
})

test("shades move toward white or black", () => {
  assert.equal(shadeHex("#808080", 0), "#808080")
  assert.equal(shadeHex("#000000", 1), "#ffffff")
  assert.equal(shadeHex("#ffffff", -1), "#000000")
  assert.equal(shadeHex("#f00", 0.5), "#ff8080")
  assert.equal(shadeHex("oops", 0.5), "oops")
})
