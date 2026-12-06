import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { segmentEnds, targetSegments } from "../../src/engine/grid-copy.ts"
import {
  GridCopyPageNoDeps,
  WaitBeforeNextRound,
  currentGridPicture
} from "../../src/features/grid-copy/grid-copy-page.ts"
import { GridCopyEvents, GridCopyMessage } from "../../src/features/grid-copy/grid-copy-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.gridCopy

const start = (seed: number) =>
  Story.make(GridCopyPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Run = Effect.Success<ReturnType<typeof start>>

const at = (size: number, point: { readonly x: number; readonly y: number }) => ({
  x: point.x / size,
  y: point.y / size
})

const copyPicture = (s: Run): Run => {
  const picture = currentGridPicture(s.model, [])
  for (const key of targetSegments(picture)) {
    const [a, b] = segmentEnds(key)
    s.send(GridCopyMessage.PressedBoard(at(picture.size, a)))
    s.send(GridCopyMessage.MovedPointer(at(picture.size, b)))
    if (!s.model.solved) {
      s.send(GridCopyMessage.ReleasedBoard())
    }
  }
  return s
}

test("copying every line square by square finishes a session", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(8)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const name = currentGridPicture(s.model, []).name
        copyPicture(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.recent.at(-1), name)
        assert.equal(s.model.mistakes, 0)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, GridCopyMessage.CompletedWaitBeforeNextRound({ round }))
          assert.deepEqual(s.model.drawn, [])
          assert.notEqual(currentGridPicture(s.model, []).name, name)
        }
      }
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(GridCopyMessage.ClickedBack()).emitted(GridCopyEvents.RequestedBack())
    })
  ))

test("a line that is not in the picture is a mistake and is not drawn", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(3)
      const picture = currentGridPicture(s.model, [])
      const targets = targetSegments(picture)
      const wrong = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1]
      ]
        .flatMap(([x = 0, y = 0]) => [
          { from: { x, y }, to: { x: x + 1, y } },
          { from: { x, y }, to: { x, y: y + 1 } }
        ])
        .find(({ from, to }) => !targets.some((key) => key === `${from.x},${from.y}-${to.x},${to.y}`))
      assert.ok(wrong !== undefined)
      s.send(GridCopyMessage.PressedBoard(at(picture.size, wrong.from)))
      s.send(GridCopyMessage.MovedPointer(at(picture.size, wrong.to)))
      assert.equal(s.model.mistakes, 1)
      assert.deepEqual(s.model.drawn, [])
      assert.notEqual(s.model.wrong, null)
      s.send(GridCopyMessage.ReleasedBoard())
      s.send(GridCopyMessage.PressedBoard({ x: 0.5 / picture.size, y: 0.5 / picture.size }))
      assert.equal(s.model.anchor, null)
    })
  ))
