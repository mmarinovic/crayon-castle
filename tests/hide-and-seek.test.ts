import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { CoverTops, HideScene, TallHideScene } from "../src/constants/hide-and-seek.ts"
import { hideLevel, isSeekDone, makeHideRound, spotHides } from "../src/engine/hide-and-seek.ts"

const levels = AppConfig.hideAndSeek.levels.length

test("each scene hides the right number of friends, each peeking out a little", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 60; seed++) {
      const round = makeHideRound(level, seed)
      const spec = hideLevel(level)
      assert.equal(round.spots.length, spec.spots)
      const hiders = round.spots.filter((spot) => spot.critter !== null)
      assert.equal(hiders.length, spec.critters)
      assert.equal(new Set(hiders.map((spot) => spot.critter?.color)).size, spec.critters)
      for (const spot of round.spots) {
        assert.ok(
          spot.x - spot.size / 2 >= 0 && spot.x + spot.size / 2 <= HideScene.width,
          `level ${level} seed ${seed}`
        )
        assert.ok(spot.y <= HideScene.height && spot.y > HideScene.horizon)
        const peek = spot.critter?.peek ?? 0.5
        const hidden = spot.size * HideScene.critterWidth * HideScene.critterHeight * (1 - peek)
        const cover = spot.size * HideScene.coverHeight * (1 - CoverTops[spot.cover])
        assert.ok(hidden < cover, `level ${level} seed ${seed} spot ${spot.id}`)
      }
    }
  }
})

test("friends get smaller and peek less as the level climbs", () => {
  const first = hideLevel(1)
  const last = hideLevel(levels)
  assert.ok(last.peek < first.peek)
  assert.ok(last.scale < first.scale)
  assert.ok(last.critters > first.critters)
})

test("only spots with a friend count, and the round ends when all are found", () => {
  const round = makeHideRound(3, 21)
  const empty = round.spots.find((spot) => spot.critter === null)
  assert.ok(empty !== undefined)
  assert.equal(spotHides(round, [], empty.id), false)
  const found: Array<number> = []
  for (const spot of round.spots) {
    if (spotHides(round, found, spot.id)) {
      found.push(spot.id)
    }
  }
  assert.equal(found.length, round.critters)
  assert.equal(isSeekDone(round, found), true)
  assert.equal(spotHides(round, found, found[0] ?? 0), false)
  assert.deepEqual(makeHideRound(3, 21), round)
})

test("a tall scene for phones places the same spots inside a portrait frame, rows apart", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const round = makeHideRound(level, seed)
      for (const spot of round.spots) {
        const place = spot.tall
        assert.ok(place.x - place.size / 2 >= 0 && place.x + place.size / 2 <= TallHideScene.width)
        assert.ok(place.y <= TallHideScene.height && place.y > TallHideScene.horizon)
        assert.ok(place.size >= spot.size * 0.75, `level ${level} spot ${spot.id} stays big enough to tap`)
      }
      const rows = new Set(round.spots.map((spot) => spot.tall.y))
      assert.ok(rows.size > new Set(round.spots.map((spot) => spot.y)).size - 1)
    }
  }
})
