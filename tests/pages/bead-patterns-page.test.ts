import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeBeadRound, nextBlank } from "../../src/engine/bead-patterns.ts"
import {
  BeadPatternsEvents,
  BeadPatternsMessage,
  BeadPatternsPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/bead-patterns/bead-patterns-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.beadPatterns

const startBeads = (seed: number) =>
  Story.make(BeadPatternsPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Beads = Effect.Success<ReturnType<typeof startBeads>>

const roundOf = (s: Beads) => makeBeadRound(s.model.dealt ?? s.model.level ?? 1, s.model.seed)

const stringAll = (s: Beads): Beads => {
  const round = roundOf(s)
  for (let filled = 0; filled < round.blanks.length; filled++) {
    const color = round.beads[nextBlank(round, filled) ?? 0]
    assert.ok(color !== undefined)
    s.send(BeadPatternsMessage.PickedBead({ color }))
  }
  return s
}

const nextRound = (s: Beads): Beads =>
  s.resolve(WaitBeforeNextRound, BeadPatternsMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("stringing every round climbs the levels, keeps the finished string as dealt and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBeads(3)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const before = roundOf(s)
        stringAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        assert.deepEqual(roundOf(s), before)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.equal(s.model.filled, 0)
          assert.equal(s.model.dealt, null)
        }
      }
      assert.ok((s.model.level ?? 1) > 1)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(BeadPatternsMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      s.send(BeadPatternsMessage.ClickedBack()).emitted(BeadPatternsEvents.RequestedBack())
    })
  ))

test("a wrong bead is a mistake, and the hint stays until the next bead", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBeads(8)
      const round = roundOf(s)
      const right = round.beads[nextBlank(round, 0) ?? 0]
      const wrong = round.choices.find((color) => color !== right)
      assert.ok(wrong !== undefined && right !== undefined)
      s.send(BeadPatternsMessage.PickedBead({ color: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.filled, 0)
      s.send(BeadPatternsMessage.ClickedHint())
      assert.equal(s.model.hinted, true)
      s.send(BeadPatternsMessage.PickedBead({ color: right }))
      assert.equal(s.model.filled, 1)
      assert.equal(s.model.hinted, false)
      nextRound(s)
    })
  ))

test("picking an age jumps to that band's level and marks it", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBeads(7)
      s.send(BeadPatternsMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "bead-patterns", mark: levelMark(6) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 6)
    })
  ))
