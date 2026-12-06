import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { itemMark } from "../../src/domain/progress.ts"
import { WarmAndCoolMessage } from "../../src/features/warm-and-cool/warm-and-cool-message.ts"
import { WarmAndCoolPageNoDeps } from "../../src/features/warm-and-cool/warm-and-cool-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.warmAndCool

const startSorting = (seed: number) =>
  Story.make(WarmAndCoolPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Sorting = Effect.Success<ReturnType<typeof startSorting>>

const itemIds = Array.from({ length: config.roundSize }, (_, index) => `item-${index}`)

const sortEvery = (s: Sorting): number =>
  itemIds.reduce((misses, id) => {
    const before = s.model.misses
    s.send(WarmAndCoolMessage.PickedItem({ id })).send(WarmAndCoolMessage.TappedSide({ side: "warm" }))
    if (s.model.misses === before) {
      return misses
    }
    s.send(WarmAndCoolMessage.PickedItem({ id })).send(WarmAndCoolMessage.TappedSide({ side: "cool" }))
    return misses + 1
  }, 0)

test("the level picker shows until a level is picked, and the rolled seed waits there", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSorting(5)
      assert.equal(s.model.level, null)
      assert.equal(s.model.seed, 5)
      s.send(WarmAndCoolMessage.PickedLevel({ level: "basics" }))
      assert.equal(s.model.level, "basics")
      assert.notEqual(s.model.seed, 5)
      assert.deepEqual(s.model.landed, [])
    })
  ))

test("sorting every item to its side finishes the level, marks it won and celebrates", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSorting(5)
      s.send(WarmAndCoolMessage.PickedLevel({ level: "basics" }))
      sortEvery(s)
      assert.equal(s.model.landed.length, config.roundSize)
      assert.deepEqual(s.model.won, ["basics"])
      assert.deepEqual(s.pending[1]?.command.args, { game: "warm-and-cool", mark: itemMark("basics") })
      s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
      const finished = s.model.seed
      s.send(WarmAndCoolMessage.ClickedAgain())
      assert.equal(s.model.level, "basics")
      assert.deepEqual(s.model.landed, [])
      assert.notEqual(s.model.seed, finished)
      s.send(WarmAndCoolMessage.ClickedNext())
      assert.equal(s.model.level, "tricky")
      s.send(WarmAndCoolMessage.ClickedAllLevels())
      assert.equal(s.model.level, null)
    })
  ))

test("a wrong side is a miss, and enough misses in a row turn on the hint", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSorting(9)
      s.send(WarmAndCoolMessage.PickedLevel({ level: "basics" }))
      const id = itemIds.find((candidate) => {
        s.send(WarmAndCoolMessage.PickedItem({ id: candidate })).send(WarmAndCoolMessage.TappedSide({ side: "warm" }))
        return s.model.misses > 0
      })
      assert.ok(id !== undefined)
      assert.equal(s.model.selected, null)
      assert.equal(s.model.hint, config.hintAfter <= 1)
      for (let miss = s.model.misses; miss < config.hintAfter; miss++) {
        s.send(WarmAndCoolMessage.PickedItem({ id })).send(WarmAndCoolMessage.TappedSide({ side: "warm" }))
      }
      assert.equal(s.model.hint, true)
      s.send(WarmAndCoolMessage.PickedItem({ id })).send(WarmAndCoolMessage.TappedSide({ side: "cool" }))
      assert.equal(s.model.misses, 0)
      assert.equal(s.model.hint, false)
    })
  ))

test("painting every part of the warm picture finishes the picture level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSorting(3)
      s.send(WarmAndCoolMessage.PickedLevel({ level: "warm-picture" }))
      assert.notEqual(s.model.crayon, "")
      s.model.fills.forEach((_, index) => {
        s.send(WarmAndCoolMessage.PaintedPart({ index }))
      })
      assert.ok(s.model.fills.every((color) => color === s.model.crayon))
      assert.deepEqual(s.model.won, ["warm-picture"])
      s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
      s.send(WarmAndCoolMessage.PaintedPart({ index: 0 }))
      assert.deepEqual(s.model.won, ["warm-picture"])
    })
  ))

test("a cool crayon can't paint the warm picture, and the warm one still can", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSorting(3)
      s.send(WarmAndCoolMessage.PickedLevel({ level: "warm-picture" }))
      const warm = s.model.crayon
      s.send(WarmAndCoolMessage.PickedCrayon({ color: "#1E88E5" }))
      assert.equal(s.model.crayon, warm)
      assert.equal(s.model.missed, "#1E88E5")
      s.send(WarmAndCoolMessage.PaintedPart({ index: 0 }))
      assert.equal(s.model.fills[0], warm)
      assert.equal(s.model.missed, null)
    })
  ))
