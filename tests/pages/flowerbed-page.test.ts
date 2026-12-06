import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeFlowerRound, sameFlower } from "../../src/engine/flowerbed.ts"
import { FlowerbedPageNoDeps, WaitBeforeNextRound } from "../../src/features/flowerbed/flowerbed-page.ts"
import { FlowerbedEvents, FlowerbedMessage } from "../../src/features/flowerbed/flowerbed-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.flowerbed

const startGarden = (seed: number) =>
  Story.make(FlowerbedPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Garden = Effect.Success<ReturnType<typeof startGarden>>

const roundOf = (s: Garden) => makeFlowerRound(s.model.level ?? 1, s.model.seed)

const plantAll = (s: Garden): Garden => {
  const round = roundOf(s)
  for (const flower of round.plan) {
    s.send(FlowerbedMessage.PickedFlower({ choice: round.choices.findIndex((choice) => sameFlower(choice, flower)) }))
  }
  return s
}

const nextRound = (s: Garden): Garden =>
  s.resolve(WaitBeforeNextRound, FlowerbedMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("a clean session plants every bed, climbs a level every two beds and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startGarden(5)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        plantAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.equal(s.model.planted, 0)
        }
      }
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(FlowerbedMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      s.send(FlowerbedMessage.ClickedBack()).emitted(FlowerbedEvents.RequestedBack())
    })
  ))

test("the wrong height is a mistake that says to check the height", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startGarden(9)
      s.send(FlowerbedMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "flowerbed", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      s.send(FlowerbedMessage.PickedAge({ band: "5-6" })).resolve(MarkGameProgress, Component.noop)
      const round = roundOf(s)
      const first = round.plan[0]
      assert.ok(first !== undefined)
      const wrong = round.choices.findIndex((choice) => !sameFlower(choice, first))
      s.send(FlowerbedMessage.PickedFlower({ choice: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong)
      assert.equal(s.model.planted, 0)
      assert.ok(s.model.missKind !== null)
      plantAll(s)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.missKind, null)
      nextRound(s)
      assert.equal(s.model.mistakes, 0)
    })
  ))
