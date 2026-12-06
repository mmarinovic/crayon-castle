import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makePipeRound, solvingTaps } from "../../src/engine/paint-pipes.ts"
import {
  PaintPipesEvents,
  PaintPipesMessage,
  PaintPipesPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/paint-pipes/paint-pipes-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.paintPipes

const startPipes = (seed: number) =>
  Story.make(PaintPipesPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Pipes = Effect.Success<ReturnType<typeof startPipes>>

const roundOf = (s: Pipes) => makePipeRound(s.model.level ?? 1, s.model.seed)

const solve = (s: Pipes, extra: ReadonlyArray<number> = []): Pipes => {
  for (const cell of [...extra, ...solvingTaps(roundOf(s))]) {
    s.send(PaintPipesMessage.TappedPipe({ cell }))
  }
  return s
}

const nextRound = (s: Pipes): Pipes =>
  s.resolve(WaitBeforeNextRound, PaintPipesMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("joining the pipes with the fewest taps climbs a level every two boards and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPipes(3)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        solve(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.deepEqual(s.model.taps, [])
        }
      }
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(PaintPipesMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      s.send(PaintPipesMessage.ClickedBack()).emitted(PaintPipesEvents.RequestedBack())
    })
  ))

test("a board solved with many spare taps doesn't climb", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPipes(6)
      const spare = Array.from({ length: config.spareTaps * config.ladder.struggleMistakes * 4 }, () => 0)
      solve(s, spare)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.bumped, false)
      nextRound(s)
      solve(s, spare)
      assert.equal(s.model.level, 1)
      nextRound(s)
    })
  ))

test("picking an age deals the oldest band's bigger board", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPipes(7)
      s.send(PaintPipesMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "paint-pipes", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 5)
      assert.equal(roundOf(s).lines.length, 1)
      s.send(PaintPipesMessage.TappedPipe({ cell: 0 }))
      assert.deepEqual(s.model.taps, [0])
    })
  ))
