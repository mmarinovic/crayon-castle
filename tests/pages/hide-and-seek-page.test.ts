import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeHideRound } from "../../src/engine/hide-and-seek.ts"
import {
  HideAndSeekEvents,
  HideAndSeekMessage,
  HideAndSeekPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/hide-and-seek/hide-and-seek-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.hideAndSeek

const startSeek = (seed: number) =>
  Story.make(HideAndSeekPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Seek = Effect.Success<ReturnType<typeof startSeek>>

const roundOf = (s: Seek) => makeHideRound(s.model.level ?? 1, s.model.seed)

const findAll = (s: Seek): Seek => {
  for (const spot of roundOf(s).spots) {
    if (spot.critter !== null) {
      s.send(HideAndSeekMessage.TappedSpot({ spot: spot.id }))
    }
  }
  return s
}

const nextRound = (s: Seek): Seek =>
  s.resolve(WaitBeforeNextRound, HideAndSeekMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("finding every friend each round climbs a level every two scenes and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSeek(2)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        findAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          assert.equal(s.model.dealt, (s.model.level ?? 0) - 1)
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.deepEqual(s.model.found, [])
        }
      }
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(HideAndSeekMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      s.send(HideAndSeekMessage.ClickedBack()).emitted(HideAndSeekEvents.RequestedBack())
    })
  ))

test("an empty hiding place is a mistake, and a found friend can't be found twice", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSeek(5)
      const round = roundOf(s)
      const empty = round.spots.find((spot) => spot.critter === null)
      const hider = round.spots.find((spot) => spot.critter !== null)
      assert.ok(empty !== undefined && hider !== undefined)
      s.send(HideAndSeekMessage.TappedSpot({ spot: empty.id }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, empty.id)
      s.send(HideAndSeekMessage.TappedSpot({ spot: hider.id }))
      s.send(HideAndSeekMessage.TappedSpot({ spot: hider.id }))
      assert.deepEqual(s.model.found, [hider.id])
      assert.equal(s.model.missed, null)
    })
  ))

test("picking an age hides more, smaller friends", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSeek(7)
      const before = roundOf(s).critters
      s.send(HideAndSeekMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "hide-and-seek", mark: levelMark(4) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 4)
      assert.ok(roundOf(s).critters > before)
    })
  ))
