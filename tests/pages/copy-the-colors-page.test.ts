import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeCopyRound, targetOf } from "../../src/engine/copy-the-colors.ts"
import { CopyTheColorsMessage } from "../../src/features/copy-the-colors/copy-the-colors-message.ts"
import {
  CopyTheColorsPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/copy-the-colors/copy-the-colors-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.copyTheColors

const startCopy = (seed: number) =>
  Story.make(CopyTheColorsPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Copy = Effect.Success<ReturnType<typeof startCopy>>

const roundOf = (s: Copy) => makeCopyRound(s.model.level ?? 1, s.model.seed, s.model.round)

const copyAll = (s: Copy): Copy => {
  const round = roundOf(s)
  round.open.forEach((area) => {
    s.send(CopyTheColorsMessage.PickedCrayon({ color: targetOf(round, area) ?? "red" }))
    s.send(CopyTheColorsMessage.TappedArea({ area }))
  })
  return s
}

const nextRound = (s: Copy): Copy =>
  s.resolve(WaitBeforeNextRound, CopyTheColorsMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("the wrong crayon is a miss, and the right one paints the area", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startCopy(5)
      const round = roundOf(s)
      const area = round.open[0]
      assert.ok(area !== undefined)
      s.send(CopyTheColorsMessage.TappedArea({ area }))
      assert.equal(s.model.needCrayon, true)
      const wrong = round.crayons.find((color) => color !== targetOf(round, area))
      assert.ok(wrong !== undefined)
      s.send(CopyTheColorsMessage.PickedCrayon({ color: wrong })).send(CopyTheColorsMessage.TappedArea({ area }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, area)
      assert.deepEqual(s.model.painted, [])
      s.send(CopyTheColorsMessage.PickedCrayon({ color: targetOf(round, area) ?? "red" }))
      s.send(CopyTheColorsMessage.TappedArea({ area }))
      assert.deepEqual(s.model.painted, [area])
      assert.equal(s.model.missed, null)
    })
  ))

test("a clean session climbs a level after two pictures and finishes after the last", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startCopy(5)
      const pictures = new Set<string>()
      for (let round = 1; round <= config.roundsPerSession; round++) {
        pictures.add(roundOf(s).picture)
        copyAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (round === 2) {
          assert.deepEqual(
            s.pending.find((pending) => pending.command.name === "games/MarkGameProgress")?.command.args,
            { game: "copy-the-colors", mark: levelMark(2) }
          )
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.equal(s.model.solved, false)
        }
      }
      assert.equal(pictures.size, config.roundsPerSession)
      assert.equal(s.model.finished, true)
      assert.equal(s.model.level, 2)
      s.resolve(Celebrate, Component.noop)
      s.send(CopyTheColorsMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      assert.equal(s.model.finished, false)
    })
  ))
