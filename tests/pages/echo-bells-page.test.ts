import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeTune } from "../../src/engine/echo-bells.ts"
import {
  EchoBellsEvents,
  EchoBellsMessage,
  EchoBellsPageNoDeps,
  WaitBeforeNextRound,
  WaitForNote,
  WaitToUnlight
} from "../../src/features/echo-bells/echo-bells-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.echoBells

const startBells = (seed: number) =>
  Story.make(EchoBellsPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Bells = Effect.Success<ReturnType<typeof startBells>>

const tuneOf = (s: Bells) => makeTune(s.model.level ?? 1, s.model.seed)

const hearTune = (s: Bells): Bells => {
  while (s.model.phase === "listen") {
    s.resolve(WaitForNote, EchoBellsMessage.CompletedWaitForNote({ token: s.model.token }))
  }
  return s
}

const ringTune = (s: Bells): Bells => {
  tuneOf(s).notes.forEach((bell) => {
    s.send(EchoBellsMessage.ClickedBell({ bell }))
  })
  return s.resolve(WaitToUnlight, EchoBellsMessage.CompletedWaitToUnlight({ token: s.model.token }))
}

test("the rolled seed picks the first tune, which plays note by note before the child's turn", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBells(4)
      assert.equal(s.model.seed, 4)
      assert.equal(s.model.phase, "ready")
      s.send(EchoBellsMessage.ClickedListen())
      assert.equal(s.model.phase, "listen")
      const lit: Array<number | null> = []
      while (s.model.phase === "listen") {
        s.resolve(WaitForNote, EchoBellsMessage.CompletedWaitForNote({ token: s.model.token }))
        lit.push(s.model.lit)
      }
      assert.deepEqual(lit, [...tuneOf(s).notes, null])
      assert.equal(s.model.phase, "turn")
    })
  ))

test("echoing every tune climbs the levels, plays a new tune each round and finishes the session", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBells(4)
      const seeds = new Set([s.model.seed])
      s.send(EchoBellsMessage.ClickedListen())
      for (let round = 1; round <= config.roundsPerSession; round++) {
        hearTune(s)
        ringTune(s)
        assert.equal(s.model.phase, "solved")
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, EchoBellsMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(s.model.phase, "listen")
          seeds.add(s.model.seed)
        }
      }
      assert.equal(seeds.size, config.roundsPerSession)
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(EchoBellsMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.phase, "ready")
      assert.ok(!seeds.has(s.model.seed))
      s.send(EchoBellsMessage.ClickedBack()).emitted(EchoBellsEvents.RequestedBack())
    })
  ))

test("a wrong bell counts a mistake and replays the same tune from the start", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBells(8)
      s.send(EchoBellsMessage.ClickedListen())
      hearTune(s)
      const tune = tuneOf(s)
      const wrong = (tune.notes[0] ?? 0) === 0 ? 1 : 0
      s.send(EchoBellsMessage.ClickedBell({ bell: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.phase, "listen")
      hearTune(s)
      assert.deepEqual(tuneOf(s).notes, tune.notes)
      ringTune(s)
      assert.equal(s.model.phase, "solved")
      assert.equal(s.model.level, 1)
      s.resolve(WaitBeforeNextRound, EchoBellsMessage.CompletedWaitBeforeNextRound({ round: 1 }))
      hearTune(s)
    })
  ))

test("picking an age starts that band's level with a fresh tune and marks it", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBells(4)
      s.send(EchoBellsMessage.ToggledAge())
      assert.equal(s.model.ageOpen, true)
      s.send(EchoBellsMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "echo-bells", mark: levelMark(6) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 6)
      assert.equal(s.model.ageOpen, false)
      assert.equal(s.model.phase, "ready")
      assert.notEqual(s.model.seed, 4)
    })
  ))
