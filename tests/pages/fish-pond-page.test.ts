import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { fishFits, isCatchDone, makeFishRound } from "../../src/engine/fish-pond.ts"
import {
  FishPondEvents,
  FishPondMessage,
  FishPondPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/fish-pond/fish-pond-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.fishPond

const startPond = (seed: number) =>
  Story.make(FishPondPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Pond = Effect.Success<ReturnType<typeof startPond>>

const pondOf = (s: Pond) => makeFishRound(s.model.level ?? 1, s.model.seed)

const catchAll = (s: Pond): Pond => {
  const round = pondOf(s)
  const caught: Array<number> = []
  for (const fish of round.fish) {
    if (!isCatchDone(round, caught) && fishFits(round, caught, fish.id)) {
      s.send(FishPondMessage.TappedFish({ fish: fish.id }))
      caught.push(fish.id)
    }
  }
  return s
}

const nextRound = (s: Pond): Pond =>
  s.resolve(WaitBeforeNextRound, FishPondMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("the rolled seed lays out the first pond", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPond(7)
      assert.equal(s.model.seed, 7)
      assert.equal(s.model.round, 0)
      assert.deepEqual(s.model.caught, [])
    })
  ))

test("a clean session climbs a level every two rounds, deals a new pond each round and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPond(7)
      const seeds = new Set([s.model.seed])
      for (let round = 1; round <= config.roundsPerSession; round++) {
        catchAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.equal(s.model.solved, false)
          seeds.add(s.model.seed)
        }
      }
      assert.equal(seeds.size, config.roundsPerSession)
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(FishPondMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.finished, false)
      assert.ok(!seeds.has(s.model.seed))
      s.send(FishPondMessage.ClickedBack()).emitted(FishPondEvents.RequestedBack())
    })
  ))

test("a wrong fish is a mistake that keeps the round open", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPond(11)
      s.send(FishPondMessage.PickedAge({ band: "5-6" })).resolve(MarkGameProgress, Component.noop)
      const wrong = pondOf(s).fish.find((fish) => !fishFits(pondOf(s), [], fish.id))
      assert.ok(wrong !== undefined)
      s.send(FishPondMessage.TappedFish({ fish: wrong.id }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong.id)
      assert.equal(s.model.solved, false)
      catchAll(s)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.missed, null)
      nextRound(s)
      assert.equal(s.model.mistakes, 0)
    })
  ))

test("picking an age jumps to that band's level, marks it and deals a new pond", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPond(7)
      s.send(FishPondMessage.ToggledAge())
      assert.equal(s.model.ageOpen, true)
      s.send(FishPondMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "fish-pond", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.band, "7-8")
      assert.equal(s.model.level, 5)
      assert.equal(s.model.ageOpen, false)
      assert.notEqual(s.model.seed, 7)
    })
  ))
