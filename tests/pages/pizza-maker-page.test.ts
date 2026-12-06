import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makePizzaOrder } from "../../src/engine/pizza-maker.ts"
import { PizzaMakerPageNoDeps, WaitBeforeNextRound } from "../../src/features/pizza-maker/pizza-maker-page.ts"
import { PizzaMakerEvents, PizzaMakerMessage } from "../../src/features/pizza-maker/pizza-maker-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.pizzaMaker

const startKitchen = (seed: number) =>
  Story.make(PizzaMakerPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Kitchen = Effect.Success<ReturnType<typeof startKitchen>>

const orderOf = (s: Kitchen) => makePizzaOrder(s.model.level ?? 1, s.model.seed)

const makeOrder = (s: Kitchen): Kitchen => {
  for (const [half, asks] of orderOf(s).halves.entries()) {
    s.send(PizzaMakerMessage.PickedHalf({ half }))
    for (const ask of asks) {
      for (let count = 0; count < ask.count; count++) {
        s.send(PizzaMakerMessage.PickedTopping({ topping: ask.topping }))
      }
    }
  }
  return s.send(PizzaMakerMessage.ClickedServe())
}

const nextRound = (s: Kitchen): Kitchen =>
  s.resolve(WaitBeforeNextRound, PizzaMakerMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("a clean session serves every order, climbs a level every two pizzas and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startKitchen(7)
      const seeds = new Set([s.model.seed])
      for (let round = 1; round <= config.roundsPerSession; round++) {
        makeOrder(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.deepEqual(s.model.placed, [])
          seeds.add(s.model.seed)
        }
      }
      assert.equal(seeds.size, config.roundsPerSession)
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(PizzaMakerMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.finished, false)
      s.send(PizzaMakerMessage.ClickedBack()).emitted(PizzaMakerEvents.RequestedBack())
    })
  ))

test("serving the wrong count is a mistake that points at the topping and half to check", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startKitchen(11)
      s.send(PizzaMakerMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "pizza-maker", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      const order = orderOf(s)
      assert.equal(order.halves.length, 2)
      const right = order.halves[1]?.[0]
      assert.ok(right !== undefined)
      s.send(PizzaMakerMessage.PickedHalf({ half: 1 }))
      s.send(PizzaMakerMessage.PickedTopping({ topping: right.topping }))
      s.send(PizzaMakerMessage.ClickedServe())
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.solved, false)
      assert.equal(s.model.missed?.half, 0)
      s.send(PizzaMakerMessage.TappedPlaced({ index: 0 }))
      assert.deepEqual(s.model.placed, [])
      makeOrder(s)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.missed, null)
      nextRound(s)
      assert.equal(s.model.mistakes, 0)
    })
  ))

test("free pizza takes any toppings and bakes without an order", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startKitchen(3)
      s.send(PizzaMakerMessage.ClickedFreePizza())
      assert.equal(s.model.free, true)
      s.send(PizzaMakerMessage.ClickedBake())
      assert.equal(s.model.baked, false)
      s.send(PizzaMakerMessage.PickedTopping({ topping: "pineapple" }))
      s.send(PizzaMakerMessage.PickedTopping({ topping: "olive" }))
      s.send(PizzaMakerMessage.ClickedServe())
      assert.equal(s.model.mistakes, 0)
      s.send(PizzaMakerMessage.ClickedBake())
      assert.equal(s.model.baked, true)
      s.send(PizzaMakerMessage.PickedTopping({ topping: "olive" }))
      assert.equal(s.model.placed.length, 2)
      s.send(PizzaMakerMessage.ClickedFreshPizza())
      assert.deepEqual(s.model.placed, [])
      s.send(PizzaMakerMessage.ClickedOrders())
      assert.equal(s.model.free, false)
      assert.equal(s.model.round, 0)
    })
  ))
