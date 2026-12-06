import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { AppConfig } from "../../src/config.ts"
import type { Preferences } from "../../src/domain/preferences.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { calledCell, makeBingoCard } from "../../src/engine/color-bingo.ts"
import {
  ColorBingoEvents,
  ColorBingoMessage,
  ColorBingoPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/color-bingo/color-bingo-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.colorBingo

const startBingo = (seed: number, preferences: Preferences = quietPreferences) =>
  Story.make(ColorBingoPageNoDeps, { preferences }).pipe(Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", [])))

type Bingo = Effect.Success<ReturnType<typeof startBingo>>

const cardOf = (s: Bingo) => makeBingoCard(s.model.level ?? 1, s.model.seed)

const callOut = (s: Bingo): number => calledCell(cardOf(s), s.model.marked, s.model.seed)

const playCard = (s: Bingo): Bingo => {
  while (!s.model.solved) {
    s.send(ColorBingoMessage.TappedCell({ cell: callOut(s) }))
  }
  return s
}

const nextRound = (s: Bingo): Bingo =>
  s.resolve(WaitBeforeNextRound, ColorBingoMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("a clean session shouts bingo on every card, climbs a level and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBingo(5)
      const seeds = new Set([s.model.seed])
      for (let round = 1; round <= config.roundsPerSession; round++) {
        playCard(s)
        assert.equal(s.model.round, round)
        assert.equal(s.model.mistakes, 0)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.deepEqual(s.model.marked, [])
          seeds.add(s.model.seed)
        }
      }
      assert.equal(seeds.size, config.roundsPerSession)
      assert.equal(s.model.level, 2)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(ColorBingoMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.finished, false)
      s.send(ColorBingoMessage.ClickedBack()).emitted(ColorBingoEvents.RequestedBack())
    })
  ))

test("a wrong color is a mistake that keeps the call", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBingo(8)
      const called = callOut(s)
      const wrong = (called + 1) % cardOf(s).cells.length
      s.send(ColorBingoMessage.TappedCell({ cell: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong)
      assert.deepEqual(s.model.marked, [])
      assert.equal(callOut(s), called)
      s.send(ColorBingoMessage.TappedCell({ cell: called }))
      assert.deepEqual(s.model.marked, [called])
      assert.equal(s.model.missed, null)
    })
  ))

test("with the voice on, the caller says each new color", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* Story.make(ColorBingoPageNoDeps, { preferences: { ...quietPreferences, voice: true } }).pipe(
        Effect.map((story) => story.loaded("progress", []).pipe(rolled(3)))
      )
      const first = s.pending.find((pending) => pending.command.name === "speech/SpeakWords")
      assert.ok(first !== undefined)
      s.resolve(SpeakWords, Component.noop)
      s.send(ColorBingoMessage.TappedCell({ cell: callOut(s) }))
      assert.ok(s.pending.some((pending) => pending.command.name === "speech/SpeakWords"))
      s.resolve(SpeakWords, Component.noop)
    })
  ))

test("picking an age jumps to that band's level and deals a new card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBingo(7)
      s.send(ColorBingoMessage.ToggledAge())
      assert.equal(s.model.ageOpen, true)
      s.send(ColorBingoMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "color-bingo", mark: levelMark(4) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 4)
      assert.equal(cardOf(s).size, 4)
      assert.notEqual(s.model.seed, 7)
    })
  ))
