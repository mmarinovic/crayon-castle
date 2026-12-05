import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { HuntLevels, HuntPaints, HuntScenes, ToddlerLevels, ToddlerShapes } from "../src/constants/color-hunt.ts"
import type { HuntColor } from "../src/constants/color-hunt.ts"
import type { HuntDeal } from "../src/engine/color-hunt.ts"
import {
  dealHunt,
  hintAfterMiss,
  isMatch,
  isRoundDone,
  matchingObjects,
  objectsLeft,
  toddlerSpot,
  toddlerTilt
} from "../src/engine/color-hunt.ts"
import { seededRandom } from "../src/engine/random.ts"

const options = {
  rounds: AppConfig.colorHunt.rounds,
  minPerColor: AppConfig.colorHunt.minPerColor,
  maxPerColor: AppConfig.colorHunt.maxPerColor
}

test("every scene is busy enough and its objects don't pile up on each other", () => {
  assert.ok(HuntScenes.length >= 4)
  for (const scene of HuntScenes) {
    assert.ok(scene.spots.length >= 20 && scene.spots.length <= 30, scene.id)
    for (const view of [AppConfig.colorHunt.wide, AppConfig.colorHunt.tall]) {
      const scale = view.width < view.height ? AppConfig.colorHunt.tallScale : 1
      scene.spots.forEach((spot, index) => {
        scene.spots.slice(index + 1).forEach((other) => {
          const distance = Math.hypot((spot.x - other.x) * view.width, (spot.y - other.y) * view.height)
          assert.ok(distance > ((spot.size + other.size) / 2) * scale * 0.9, `${scene.id} ${spot.kind}/${other.kind}`)
        })
      })
    }
  }
})

test("every level plays in a known scene with known colors", () => {
  for (const level of [...HuntLevels, ...ToddlerLevels]) {
    assert.ok(
      HuntScenes.some((scene) => scene.id === level.scene),
      level.id
    )
    for (const color of level.colors) {
      assert.ok(color in HuntPaints)
    }
  }
  for (const level of ToddlerLevels) {
    assert.equal(level.colors.length, 2)
  }
  assert.deepEqual(HuntLevels[0]?.colors, ["red", "blue", "yellow", "green"])
})

test("a deal uses only the level's colors and gives every target a fair number of objects", () => {
  for (const level of HuntLevels) {
    const scene = HuntScenes.find((candidate) => candidate.id === level.scene)
    assert.ok(scene)
    for (let seed = 0; seed < 100; seed++) {
      const deal: HuntDeal<HuntColor> = dealHunt(scene.spots.length, level.colors, options, seededRandom(seed))
      assert.equal(deal.colors.length, scene.spots.length)
      assert.equal(deal.targets.length, options.rounds)
      assert.equal(new Set(deal.targets).size, deal.targets.length)
      for (const color of deal.colors) {
        assert.ok(level.colors.includes(color))
      }
      for (const target of deal.targets) {
        const count = matchingObjects(deal.colors, target).length
        assert.ok(count >= options.minPerColor && count <= options.maxPerColor, `${level.id} ${target} ${count}`)
      }
    }
  }
})

test("a toddler deal splits the big objects between two colors", () => {
  for (const level of ToddlerLevels) {
    const deal = dealHunt(
      ToddlerShapes[level.scene].length,
      level.colors,
      { ...options, rounds: AppConfig.colorHunt.toddlerRounds },
      seededRandom(3)
    )
    assert.deepEqual([...deal.targets].sort(), [...level.colors].sort())
    for (const target of deal.targets) {
      assert.ok(matchingObjects(deal.colors, target).length >= options.minPerColor)
    }
  }
})

test("the same seed deals the same round and other seeds shuffle the colors", () => {
  const palette = HuntLevels[2]?.colors ?? []
  const first = dealHunt(26, palette, options, seededRandom(42))
  assert.deepEqual(dealHunt(26, palette, options, seededRandom(42)), first)
  const others = Array.from({ length: 10 }, (_, seed) => dealHunt(26, palette, options, seededRandom(seed + 100)))
  assert.ok(others.some((deal) => deal.colors.join() !== first.colors.join()))
})

test("a round is done once every object of the color is found", () => {
  const colors = ["red", "blue", "red", "green", "red"] as const
  assert.deepEqual(matchingObjects(colors, "red"), [0, 2, 4])
  assert.equal(isMatch(colors, 1, "red"), false)
  assert.equal(isMatch(colors, 2, "red"), true)
  assert.deepEqual(objectsLeft(colors, [0, 3], "red"), [2, 4])
  assert.equal(isRoundDone(colors, [0, 2], "red"), false)
  assert.equal(isRoundDone(colors, [0, 2, 4], "red"), true)
})

test("toddler spots sit inside the scene without touching", () => {
  for (const wide of [true, false]) {
    const spots = Array.from({ length: 8 }, (_, index) => toddlerSpot(index, 8, wide))
    for (const spot of spots) {
      assert.ok(spot.x > 0 && spot.x < 1 && spot.y > 0 && spot.y < 1)
    }
    assert.equal(new Set(spots.map((spot) => `${spot.x},${spot.y}`)).size, 8)
  }
})

test("toddler shapes lean one way and then the other", () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((index) => toddlerTilt(index, AppConfig.colorHunt.toddlerTilt)),
    [-6, 6, -6, 6]
  )
})

test("enough misses in a row point at the next object left to find", () => {
  const after = AppConfig.colorHunt.hintAfterMisses
  assert.equal(hintAfterMiss(after - 1, [4, 7], null, after), null)
  assert.equal(hintAfterMiss(after, [4, 7], null, after), 4)
  assert.equal(hintAfterMiss(after + 2, [], 9, after), 9)
  assert.equal(hintAfterMiss(1, [4], 9, after), 9)
})
