import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { AppConfig } from "../../src/config.ts"
import { exampleChoices } from "../../src/components/game-kit/picture-picker.ts"
import {
  BuildDifferences,
  SpotTheDifferenceMessage,
  SpotTheDifferencePageNoDeps,
  WaitForHint,
  WaitForMiss
} from "../../src/features/spot-the-difference/spot-the-difference-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.spotTheDifference

const spots = [
  { kind: "recolor" as const, x: 80, y: 80, radius: 30 },
  { kind: "recolor" as const, x: 300, y: 120, radius: 30 },
  { kind: "sticker" as const, x: 200, y: 320, radius: 30 }
]

const startSpotting = (seed: number) =>
  Story.make(SpotTheDifferencePageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => {
      s.pipe(rolled(seed)).loaded("progress", []).loaded("gallery", [])
      const choice = exampleChoices(seed, 1, "en")[0]
      assert.ok(choice !== undefined)
      s.send(SpotTheDifferenceMessage.PickedPicture({ choice }))
      s.resolve(
        BuildDifferences,
        SpotTheDifferenceMessage.SucceededBuildDifferences({ set: { left: "left.png", right: "right.png", spots } })
      )
      return s
    })
  )

test("a tap that misses every difference marks the spot briefly, and repeated misses light up the hint", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSpotting(4)
      assert.equal(s.model.status, "ready")
      for (let miss = 1; miss <= config.glowHintAfterMisses; miss++) {
        s.send(SpotTheDifferenceMessage.TappedPicture({ x: 390, y: 390 }))
        assert.deepEqual(s.model.miss, { x: 390, y: 390 })
        assert.equal(s.model.misses, miss)
        assert.deepEqual(s.model.found, [])
      }
      s.resolve(WaitForMiss, SpotTheDifferenceMessage.CompletedWaitForMiss({ misses: s.model.misses }))
      assert.equal(s.model.miss, null)
      s.send(SpotTheDifferenceMessage.TappedPicture({ x: 82, y: 78 }))
      assert.deepEqual(s.model.found, [0])
      assert.equal(s.model.misses, 0)
    })
  ))

test("finding every difference celebrates, and a stale miss timer leaves a newer miss alone", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSpotting(6)
      s.send(SpotTheDifferenceMessage.TappedPicture({ x: 390, y: 10 }))
      s.send(SpotTheDifferenceMessage.TappedPicture({ x: 10, y: 390 }))
      s.resolve(WaitForMiss, SpotTheDifferenceMessage.CompletedWaitForMiss({ misses: 1 }))
      assert.deepEqual(s.model.miss, { x: 10, y: 390 })
      s.send(SpotTheDifferenceMessage.ClickedHint())
      s.resolve(WaitForHint, SpotTheDifferenceMessage.CompletedWaitForHint({ index: s.model.hint ?? 0 }))
      for (const spot of spots) {
        s.send(SpotTheDifferenceMessage.TappedPicture({ x: spot.x, y: spot.y }))
      }
      assert.equal(s.model.found.length, spots.length)
      assert.equal(s.model.miss, null)
      s.resolve(Celebrate, Component.noop)
    })
  ))
