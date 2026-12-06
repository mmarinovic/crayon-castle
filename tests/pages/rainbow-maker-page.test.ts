import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { archColor, makeRainbow } from "../../src/engine/rainbow-maker.ts"
import {
  RainbowMakerMessage,
  RainbowMakerPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/rainbow-maker/rainbow-maker-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const startRainbow = (seed: number) =>
  Story.make(RainbowMakerPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Board = Effect.Success<ReturnType<typeof startRainbow>>

const paintRainbow = (s: Board): Board => {
  const rainbow = makeRainbow(s.model.level ?? 1, s.model.seed)
  rainbow.open.forEach((arch) => {
    s.send(RainbowMakerMessage.PickedCrayon({ color: archColor(arch) }))
  })
  return s
}

test("a level up keeps the solved rainbow dealt at the level it was played at", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startRainbow(4)
      paintRainbow(s)
      assert.equal(s.model.solved, true)
      s.resolve(WaitBeforeNextRound, RainbowMakerMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))
      assert.equal(s.model.dealt, null)
      paintRainbow(s)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.level, 2)
      assert.equal(s.model.dealt, 1)
      assert.equal(s.model.done, makeRainbow(1, s.model.seed).open.length)
      s.resolve(MarkGameProgress, Component.noop)
      s.resolve(WaitBeforeNextRound, RainbowMakerMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))
      assert.equal(s.model.dealt, null)
      assert.equal(s.model.done, 0)
    })
  ))
