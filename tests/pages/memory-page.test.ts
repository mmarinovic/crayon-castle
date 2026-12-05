import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { nextSeed } from "../../src/engine/random.ts"
import { MemoryPageNoDeps, WaitBeforeFlipBack } from "../../src/features/memory/memory-page.ts"
import { MemoryMessage } from "../../src/features/memory/memory-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const counts = AppConfig.memory.cardCounts

const startTable = (seed: number) =>
  Story.make(MemoryPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Table = Effect.Success<ReturnType<typeof startTable>>

const facesOf = (s: Table): ReadonlyArray<number> => s.model.game?.faces ?? []

const pairsOf = (s: Table): ReadonlyArray<readonly [number, number]> => {
  const faces = facesOf(s)
  return faces.flatMap((face, index) => {
    const twin = faces.indexOf(face, index + 1)
    return twin === -1 ? [] : [[index, twin] as const]
  })
}

const mismatch = (s: Table): readonly [number, number] => {
  const faces = facesOf(s)
  const other = faces.findIndex((face) => face !== faces[0])
  return [0, other]
}

const matchAll = (s: Table): Table => {
  for (const [first, second] of pairsOf(s)) {
    s.send(MemoryMessage.ClickedCard({ index: first })).send(MemoryMessage.ClickedCard({ index: second }))
  }
  return s.resolve(Celebrate, Component.noop)
}

test("start deals a deck from the rolled seed at the saved level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable(7)
      assert.equal(s.model.game, null)
      s.send(MemoryMessage.ClickedStart())
      assert.equal(s.model.seed, nextSeed(7))
      assert.equal(facesOf(s).length, counts[1])
      const same = yield* startTable(7)
      same.send(MemoryMessage.ClickedStart())
      assert.deepEqual(facesOf(same), facesOf(s))
      const other = yield* startTable(8)
      other.send(MemoryMessage.ClickedStart())
      assert.notDeepEqual(facesOf(other), facesOf(s))
    })
  ))

test("two clean games climb to more cards and every Again deals a new deck", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable(7)
      s.send(MemoryMessage.ClickedStart())
      const firstSeed = s.model.seed
      matchAll(s)
      assert.equal(s.model.level, 2)
      s.send(MemoryMessage.ClickedAgain())
      assert.notEqual(s.model.seed, firstSeed)
      matchAll(s).resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 3)
      assert.equal(s.model.change, "up")
      s.send(MemoryMessage.ClickedAgain())
      assert.equal(facesOf(s).length, counts[2])
      assert.equal(s.model.change, null)
    })
  ))

test("a mismatch turns both cards back after the wait", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable(7)
      s.send(MemoryMessage.ClickedStart())
      const [first, second] = mismatch(s)
      s.send(MemoryMessage.ClickedCard({ index: first })).send(MemoryMessage.ClickedCard({ index: second }))
      assert.deepEqual(s.model.game?.open, [first, second])
      s.resolve(WaitBeforeFlipBack, MemoryMessage.CompletedWaitBeforeFlipBack())
      assert.deepEqual(s.model.game?.open, [])
      assert.equal(s.model.game?.moves, 1)
    })
  ))

test("picking a card count starts that level and two players hand over after a miss", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startTable(7)
      s.send(MemoryMessage.PickedCards({ cards: counts[0] ?? 6 })).send(MemoryMessage.PickedPlayers({ players: 2 }))
      s.send(MemoryMessage.ClickedStart())
      assert.equal(facesOf(s).length, counts[0])
      assert.equal(s.model.game?.turn, 0)
      const [first, second] = mismatch(s)
      s.send(MemoryMessage.ClickedCard({ index: first })).send(MemoryMessage.ClickedCard({ index: second }))
      s.resolve(WaitBeforeFlipBack, MemoryMessage.CompletedWaitBeforeFlipBack())
      assert.equal(s.model.handover, true)
      assert.equal(s.model.game?.turn, 1)
      s.send(MemoryMessage.ClickedCard({ index: first }))
      assert.deepEqual(s.model.game?.open, [])
      s.send(MemoryMessage.ClickedReady())
      assert.equal(s.model.handover, false)
      s.send(MemoryMessage.ClickedChangeGame())
      assert.equal(s.model.game, null)
    })
  ))
