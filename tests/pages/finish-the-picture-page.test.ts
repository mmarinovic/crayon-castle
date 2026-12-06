import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { missingPaths, samplePath } from "../../src/engine/finish-picture.ts"
import {
  FinishThePicturePageNoDeps,
  WaitBeforeNextRound,
  currentPicture
} from "../../src/features/finish-the-picture/finish-the-picture-page.ts"
import {
  FinishThePictureEvents,
  FinishThePictureMessage
} from "../../src/features/finish-the-picture/finish-the-picture-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.finishPicture

const start = (seed: number) =>
  Story.make(FinishThePicturePageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Run = Effect.Success<ReturnType<typeof start>>

const drawMissingHalf = (s: Run): Run => {
  for (const path of missingPaths(currentPicture(s.model, []))) {
    if (s.model.solved) {
      break
    }
    const points = samplePath(path.closed ? [...path.points, path.points[0] ?? { x: 0, y: 0 }] : path.points, 0.02)
    s.send(FinishThePictureMessage.PressedBoard(points[0] ?? { x: 0, y: 0 }))
    for (const point of points.slice(1)) {
      if (!s.model.solved) {
        s.send(FinishThePictureMessage.MovedPointer(point))
      }
    }
    if (!s.model.solved) {
      s.send(FinishThePictureMessage.ReleasedBoard())
    }
  }
  return s
}

test("drawing the missing half colors the picture in and plays through a session", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(21)
      const seen: Array<string> = []
      for (let round = 1; round <= config.roundsPerSession; round++) {
        seen.push(currentPicture(s.model, []).id)
        drawMissingHalf(s)
        assert.equal(s.model.solved, true, `round ${round}`)
        assert.equal(s.model.recent.at(-1), seen.at(-1))
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, FinishThePictureMessage.CompletedWaitBeforeNextRound({ round }))
          assert.deepEqual(s.model.strokes, [])
          assert.notEqual(currentPicture(s.model, []).id, seen.at(-1))
        }
      }
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(FinishThePictureMessage.ClickedBack()).emitted(FinishThePictureEvents.RequestedBack())
    })
  ))

test("a scribble away from the missing half is a mistake and is taken back", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(4)
      s.send(FinishThePictureMessage.PressedBoard({ x: 0.1, y: 0.95 }))
      for (const x of [0.15, 0.2, 0.25, 0.3, 0.35]) {
        s.send(FinishThePictureMessage.MovedPointer({ x, y: 0.97 }))
      }
      s.send(FinishThePictureMessage.ReleasedBoard())
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, true)
      assert.equal(s.model.strokes.length, 0)
      assert.ok(s.model.covered.every((covered) => !covered))
      s.send(FinishThePictureMessage.PressedBoard({ x: 0.6, y: 0.5 }))
      assert.equal(s.model.missed, false)
      s.send(FinishThePictureMessage.ReleasedBoard())
      assert.equal(s.model.strokes.length, 1)
      s.send(FinishThePictureMessage.ClickedUndo())
      assert.equal(s.model.strokes.length, 0)
    })
  ))
