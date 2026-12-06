import assert from "node:assert/strict"
import { test } from "bun:test"
import { dabDrops, flickDrops, flickPower, roomAhead, splatShape, throwAngle } from "../src/engine/splatter.ts"
import { seededRandom } from "../src/engine/random.ts"
import { near } from "./helpers.ts"

const rules = { minPull: 20, maxPull: 220, reach: 600, dabRadius: 60 }
const furthest = (drops: ReadonlyArray<{ readonly x: number }>) => Math.max(...drops.map((drop) => drop.x))
const brush = { count: 20, size: [5, 15] as const, spread: 0.25, dab: 8 }

test("pulling further flicks harder, up to full strength", () => {
  assert.equal(flickPower({ x: 10, y: 0 }, rules), 0)
  near(flickPower({ x: 120, y: 0 }, rules), 0.5)
  assert.equal(flickPower({ x: 0, y: 900 }, rules), 1)
})

test("paint flies the opposite way from the pull", () => {
  near(throwAngle({ x: -50, y: 0 }), 0)
  near(throwAngle({ x: 0, y: 50 }), -Math.PI / 2)
})

test("a flick throws drops ahead of the brush, and a harder flick throws them further", () => {
  const origin = { x: 500, y: 500 }
  const soft = flickDrops(seededRandom(4), origin, { x: -60, y: 0 }, brush, rules)
  const hard = flickDrops(seededRandom(4), origin, { x: -220, y: 0 }, brush, rules)
  for (const drop of hard) {
    assert.ok(drop.x > origin.x)
  }
  assert.ok(furthest(hard) > furthest(soft))
  assert.ok(hard.length >= soft.length)
  assert.ok(Math.max(...hard.map((drop) => drop.x - origin.x)) <= rules.reach)
})

test("a tap without a pull dabs a little splash around the brush", () => {
  const origin = { x: 100, y: 100 }
  const drops = flickDrops(seededRandom(2), origin, { x: 3, y: 2 }, brush, rules)
  assert.deepEqual(drops, dabDrops(seededRandom(2), origin, brush, rules))
  assert.equal(drops.length, brush.dab)
  for (const drop of drops) {
    assert.ok(Math.hypot(drop.x - origin.x, drop.y - origin.y) <= rules.dabRadius)
  }
})

test("a splat outline stays round and lumpy, with beads trailing a stretched drop", () => {
  const splat = splatShape(seededRandom(8), 2.5)
  for (const radius of splat.radii) {
    assert.ok(radius > 0.4 && radius < 1.6)
  }
  assert.ok(splat.beads.length >= 2)
  assert.deepEqual(splat, splatShape(seededRandom(8), 2.5))
})

test("a hard flick toward the edge still lands on the paper", () => {
  const sheet = { width: 1000, height: 800 }
  const origin = { x: 150, y: 400 }
  const drops = flickDrops(seededRandom(6), origin, { x: 400, y: 0 }, brush, rules, sheet)
  assert.ok(drops.length > 0)
  assert.ok(drops.every((drop) => drop.x > 0))
  near(roomAhead(origin, Math.PI, sheet), 150)
  near(roomAhead({ x: 500, y: 100 }, -Math.PI / 2, sheet), 100)
})
