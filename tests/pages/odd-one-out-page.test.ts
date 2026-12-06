import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeOddRound } from "../../src/engine/odd-one-out.ts"
import {
  OddOneOutEvents,
  OddOneOutMessage,
  OddOneOutPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/odd-one-out/odd-one-out-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.oddOneOut

const startOdd = (seed: number) =>
  Story.make(OddOneOutPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Odd = Effect.Success<ReturnType<typeof startOdd>>

const roundOf = (s: Odd) => makeOddRound(s.model.dealt ?? s.model.level ?? 1, s.model.seed)

const nextRound = (s: Odd): Odd =>
  s.resolve(WaitBeforeNextRound, OddOneOutMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("tapping the odd one each round climbs the levels, keeps the solved row as dealt and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startOdd(5)
      const seeds = new Set([s.model.seed])
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const before = roundOf(s)
        const level = s.model.level ?? 1
        s.send(OddOneOutMessage.TappedItem({ index: before.odd }))
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        assert.equal(s.model.dealt, level)
        assert.deepEqual(roundOf(s), before)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.equal(s.model.solved, false)
          assert.equal(s.model.dealt, null)
          seeds.add(s.model.seed)
        }
      }
      assert.equal(seeds.size, config.roundsPerSession)
      assert.ok((s.model.level ?? 1) > 1)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(OddOneOutMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.finished, false)
      s.send(OddOneOutMessage.ClickedBack()).emitted(OddOneOutEvents.RequestedBack())
    })
  ))

test("a wrong tap is a mistake that keeps the round open", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startOdd(9)
      const round = roundOf(s)
      const wrong = round.odd === 0 ? 1 : 0
      s.send(OddOneOutMessage.TappedItem({ index: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong)
      assert.equal(s.model.solved, false)
      s.send(OddOneOutMessage.TappedItem({ index: round.odd }))
      assert.equal(s.model.solved, true)
      assert.equal(s.model.missed, null)
      nextRound(s)
    })
  ))

test("picking an age jumps to that band's level and marks it", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startOdd(7)
      s.send(OddOneOutMessage.ToggledAge())
      assert.equal(s.model.ageOpen, true)
      s.send(OddOneOutMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "odd-one-out", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 5)
      assert.equal(s.model.ageOpen, false)
      assert.notEqual(s.model.seed, 7)
    })
  ))
