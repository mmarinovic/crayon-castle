import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { makeCakeOrder } from "../../src/engine/cake-bakery.ts"
import { CakeBakeryPageNoDeps, WaitBeforeNextRound } from "../../src/features/cake-bakery/cake-bakery-page.ts"
import { CakeBakeryEvents, CakeBakeryMessage } from "../../src/features/cake-bakery/cake-bakery-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.cakeBakery

const startBakery = (seed: number) =>
  Story.make(CakeBakeryPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Bakery = Effect.Success<ReturnType<typeof startBakery>>

const orderOf = (s: Bakery) => makeCakeOrder(s.model.dealt ?? s.model.level ?? 1, s.model.seed)

const bake = (s: Bakery): Bakery => {
  const order = orderOf(s)
  for (const flavor of order.layers) {
    s.send(CakeBakeryMessage.PickedFlavor({ flavor }))
  }
  for (let candle = 0; candle < order.candles; candle++) {
    s.send(CakeBakeryMessage.AddedCandle())
  }
  return s.send(CakeBakeryMessage.ClickedServe())
}

test("a clean session bakes every order, keeps the served cake when the level climbs, and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBakery(7)
      let climbed = false
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const order = orderOf(s)
        const level = s.model.level ?? 1
        bake(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        assert.deepEqual(orderOf(s), order)
        if (s.model.bumped) {
          climbed = true
          assert.equal(s.model.dealt, level)
          assert.ok((s.model.level ?? 0) > level)
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, CakeBakeryMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(s.model.built, 0)
          assert.equal(s.model.dealt, null)
        }
      }
      assert.ok(climbed)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(CakeBakeryMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      s.send(CakeBakeryMessage.ClickedBack()).emitted(CakeBakeryEvents.RequestedBack())
    })
  ))

test("serving the wrong number of candles is a mistake and the cake waits", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBakery(3)
      const order = orderOf(s)
      for (const flavor of order.layers) {
        s.send(CakeBakeryMessage.PickedFlavor({ flavor }))
      }
      for (let candle = 0; candle <= order.candles; candle++) {
        s.send(CakeBakeryMessage.AddedCandle())
      }
      s.send(CakeBakeryMessage.ClickedServe())
      assert.equal(s.model.solved, false)
      assert.equal(s.model.missed, "candles")
      assert.equal(s.model.mistakes, 1)
      s.send(CakeBakeryMessage.RemovedCandle())
      s.send(CakeBakeryMessage.ClickedServe())
      assert.equal(s.model.solved, true)
      s.resolve(WaitBeforeNextRound, CakeBakeryMessage.CompletedWaitBeforeNextRound({ round: 1 }))
      assert.equal(s.model.mistakes, 0)
    })
  ))
