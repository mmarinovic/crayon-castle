import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  boostFor,
  easeOutBack,
  FlowerShapes,
  flutter,
  grassPlan,
  mergePlans,
  partialPath,
  petalLayout,
  resample,
  seedPlan,
  spreadAlong,
  stage,
  stampPlan,
  surpriseFor,
  vinePlan
} from "../src/engine/garden-brush.ts"
import { pathLength } from "../src/engine/geometry.ts"
import { shadeHex } from "../src/engine/color.ts"
import { near } from "./helpers.ts"

const line = Array.from({ length: 31 }, (_, index) => ({ x: 100 + index * 10, y: 500 }))

test("resampling spaces points evenly along a stroke", () => {
  const points = resample(
    [
      { x: 0, y: 0 },
      { x: 100, y: 0 }
    ],
    10
  )
  assert.equal(points.length, 11)
  near(points[5]?.x ?? 0, 50, 1e-9)
  near(pathLength(points), 100, 1e-9)
})

test("a partial path grows along the stroke", () => {
  near(pathLength(partialPath(line, 0.5)), 150, 1e-6)
  assert.deepEqual(partialPath(line, 0), [])
  assert.equal(partialPath(line, 1).length, line.length)
})

test("growth stages and easing stay in range", () => {
  assert.equal(stage(0.2, 0.4, 0.8), 0)
  near(stage(0.6, 0.4, 0.8), 0.5, 1e-9)
  assert.equal(stage(1, 0.4, 0.8), 1)
  near(easeOutBack(1), 1, 1e-9)
  near(easeOutBack(0), 0, 1e-9)
  assert.ok(easeOutBack(0.8) > 1)
})

test("seeds grow a stem along the stroke with flowers on it", () => {
  const plan = seedPlan(line, 4, 1)
  const stem = plan.shoots[0]
  assert.ok(stem)
  near(pathLength(stem.points), 300, 30)
  assert.ok(plan.blooms.length >= 3)
  assert.ok(plan.leaves.length >= 4)
  for (const bloom of plan.blooms) {
    assert.ok(bloom.start >= 0 && bloom.start <= 1)
  }
  assert.deepEqual(seedPlan(line, 4, 1), plan)
})

test("a tap of seeds sprouts one flower above the finger", () => {
  const plan = seedPlan([{ x: 300, y: 600 }], 9, 1, "tulip")
  assert.equal(plan.blooms.length, 1)
  const bloom = plan.blooms[0]
  assert.ok(bloom)
  assert.equal(bloom.shape, "tulip")
  assert.ok(bloom.at.y < 600 - 60)
})

test("vines curl tendrils and leaves along the stroke", () => {
  const plan = vinePlan(line, 3, 1)
  assert.ok(plan.shoots.length >= 4)
  assert.ok(plan.leaves.length >= 8)
  assert.ok(plan.shoots.slice(1).every((shoot) => shoot.width < (plan.shoots[0]?.width ?? 0)))
})

test("grass grows upward blades along the stroke within the budget", () => {
  const plan = grassPlan(line, 2, 1, 40, 0)
  assert.equal(plan.blades.length, 40)
  for (const blade of plan.blades) {
    assert.ok(blade.tip.y < blade.base.y)
  }
  assert.equal(plan.blooms.length, 0)
  assert.ok(grassPlan([{ x: 10, y: 10 }], 2, 1, 100, 0).blades.length >= 5)
})

test("a flower stamp blooms on a short stem", () => {
  for (const shape of FlowerShapes) {
    const plan = stampPlan({ x: 200, y: 200 }, shape, 5, 1)
    assert.equal(plan.blooms[0]?.shape, shape)
    assert.ok((plan.shoots[0]?.points[0]?.y ?? 0) > 200)
  }
})

test("every flower shape lays out petals that open wider in the sun", () => {
  for (const shape of FlowerShapes) {
    const closed = petalLayout(shape, 5, 40, 0, 0)
    const open = petalLayout(shape, 5, 40, 1, 0)
    assert.ok(closed.length >= 3, shape)
    const reach = (petals: typeof closed) => Math.max(...petals.map((petal) => petal.distance + petal.length))
    assert.ok(reach(open) > reach(closed), shape)
  }
})

test("rain near a plant boosts it, rain far away does not", () => {
  const anchors = [{ x: 100, y: 100 }]
  const options = { radius: 50, step: 0.3, max: 0.6, soak: 4 }
  const close = Array.from({ length: 6 }, (_, index) => ({ x: 100 + index * 5, y: 110 }))
  near(boostFor(anchors, [close], options), 0.3, 1e-9)
  assert.equal(boostFor(anchors, [[{ x: 600, y: 600 }]], options), 0)
  near(boostFor(anchors, [close, close, close], options), 0.6, 1e-9)
})

test("stems along a stroke stay put while side shoots may stretch", () => {
  const plan = seedPlan(line, 4, 1)
  assert.equal(plan.shoots[0]?.stretch, false)
  assert.ok(plan.shoots.slice(1).every((shoot) => shoot.stretch))
})

test("stamps along a drag merge into one plant", () => {
  const merged = mergePlans([stampPlan({ x: 0, y: 0 }, "daisy", 1, 1), stampPlan({ x: 90, y: 0 }, "rose", 2, 1)])
  assert.equal(merged.blooms.length, 2)
  assert.equal(merged.shoots.length, 2)
})

test("shading mixes a color toward black or white", () => {
  assert.equal(shadeHex("#ff0000", -0.5), "#800000")
  assert.equal(shadeHex("#000000", 1), "#ffffff")
  assert.equal(shadeHex("#123456", 0), "#123456")
  assert.equal(shadeHex("red", 0.4), "red")
})

test("surprises arrive every few plants and flutter near home", () => {
  const anchors = [{ x: 50, y: 50 }]
  assert.equal(surpriseFor(2, 3, anchors, 1), null)
  const surprise = surpriseFor(3, 3, anchors, 1)
  assert.ok(surprise)
  assert.deepEqual(surprise.home, anchors[0])
  const spot = flutter(surprise.home, 2, surprise.seed, 40)
  assert.ok(Math.hypot(spot.x - 50, spot.y - 50) < 120)
})

test("a long stroke spreads its plants along the whole path instead of stopping early", () => {
  const stroke = [
    { x: 0, y: 500 },
    { x: 1000, y: 500 }
  ]
  const short = spreadAlong(stroke, 90, 8)
  assert.equal(short.length, 8)
  assert.equal(short[0]?.x, 0)
  assert.ok((short.at(-1)?.x ?? 0) > 990)
  assert.equal(spreadAlong(stroke, 300, 8).length, 5)
  const grass = grassPlan(stroke, 1, 1, 160, 12)
  assert.ok(grass.blades.length <= 160)
  assert.ok(Math.max(...grass.blades.map((blade) => blade.base.x)) > 950)
})
