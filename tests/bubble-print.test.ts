import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  bubbleRadius,
  driftAt,
  foamBubbles,
  hitBubble,
  isPopped,
  makeBubble,
  ringPrint,
  streamCount,
  trimOldest
} from "../src/engine/bubble-print.ts"
import { seededRandom } from "../src/engine/random.ts"
import { near } from "./helpers.ts"

const rules = { startRadius: 30, maxRadius: 150, growPerSecond: 100 }

test("a held bubble grows with time and stops at the biggest size", () => {
  assert.equal(bubbleRadius(0, rules), 30)
  assert.equal(bubbleRadius(0.5, rules), 80)
  assert.equal(bubbleRadius(10, rules), 150)
  assert.equal(bubbleRadius(-1, rules), 30)
})

test("a bubble rises and sways as it floats, and pops at the end of its life", () => {
  const bubble = makeBubble(seededRandom(3), { x: 100, y: 500 }, 40, [1000, 1000])
  const start = driftAt(bubble, 0, { rise: 60, wobble: 10 })
  near(start.x, 100)
  near(start.y, 500)
  const later = driftAt(bubble, 2, { rise: 60, wobble: 10 })
  assert.ok(later.y < 500)
  assert.ok(Math.abs(later.x - 100) <= 10)
  assert.equal(isPopped(bubble, 999), false)
  assert.equal(isPopped(bubble, 1000), true)
})

test("small bubbles rise faster than big ones", () => {
  const random = seededRandom(1)
  const small = makeBubble(random, { x: 0, y: 0 }, 20, [1000, 1000])
  const big = makeBubble(random, { x: 0, y: 0 }, 120, [1000, 1000])
  const drift = { rise: 60, wobble: 0 }
  assert.ok(driftAt(small, 1, drift).y < driftAt(big, 1, drift).y)
})

test("foam makes the asked number of bubbles around the tap", () => {
  const bubbles = foamBubbles(
    seededRandom(9),
    { x: 200, y: 200 },
    {
      count: 9,
      spread: 50,
      radius: [10, 20],
      life: [500, 900]
    }
  )
  assert.equal(bubbles.length, 9)
  for (const bubble of bubbles) {
    assert.ok(Math.hypot(bubble.x - 200, bubble.y - 200) <= 50)
    assert.ok(bubble.r >= 10 && bubble.r <= 20)
    assert.ok(bubble.life >= 500 && bubble.life <= 900)
  }
})

test("a drag blows one bubble per gap travelled", () => {
  assert.equal(streamCount(0, 40), 0)
  assert.equal(streamCount(39, 40), 0)
  assert.equal(streamCount(125, 40), 3)
})

test("a tap finds the top bubble under the finger", () => {
  const bubbles = [
    { x: 0, y: 0, r: 50 },
    { x: 20, y: 0, r: 30 }
  ]
  assert.equal(hitBubble(bubbles, { x: 25, y: 5 }), 1)
  assert.equal(hitBubble(bubbles, { x: -40, y: 0 }), 0)
  assert.equal(hitBubble(bubbles, { x: 200, y: 0 }), -1)
})

test("a ring print stays close to the bubble's size and is the same for the same seed", () => {
  const print = ringPrint(seededRandom(5), 100)
  assert.deepEqual(print, ringPrint(seededRandom(5), 100))
  for (const radius of print.radii) {
    assert.ok(radius > 90 && radius < 110)
  }
  assert.ok(print.inner > 0.6 && print.inner < 0.9)
})

test("only the newest bubbles are kept", () => {
  assert.deepEqual(trimOldest([1, 2, 3, 4], 2), [3, 4])
  assert.deepEqual(trimOldest([1], 2), [1])
})
