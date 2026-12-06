import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { biggestLeft, isStacked, makeSnowRound } from "../../src/engine/snowman-stack.ts"
import { SnowmanStackPageNoDeps, WaitBeforeNextRound } from "../../src/features/snowman-stack/snowman-stack-page.ts"
import { SnowmanStackEvents, SnowmanStackMessage } from "../../src/features/snowman-stack/snowman-stack-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.snowmanStack

const startYard = (seed: number) =>
  Story.make(SnowmanStackPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Yard = Effect.Success<ReturnType<typeof startYard>>

const roundOf = (s: Yard) => makeSnowRound(s.model.dealt ?? s.model.level ?? 1, s.model.seed)

const stack = (s: Yard): Yard => {
  const round = roundOf(s)
  while (!isStacked(round, s.model.stacked)) {
    const ball = biggestLeft(round, s.model.stacked)
    assert.ok(ball !== null)
    s.send(SnowmanStackMessage.TappedBall({ ball: ball.id }))
  }
  return s.send(SnowmanStackMessage.PickedScarf({ color: "red" }))
}

test("a clean session stacks every snowman, keeps the dressed snowman when the level climbs, and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startYard(7)
      let climbed = false
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const balls = roundOf(s)
        const level = s.model.level ?? 1
        stack(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        assert.deepEqual(roundOf(s), balls)
        if (s.model.bumped) {
          climbed = true
          assert.equal(s.model.dealt, level)
          assert.ok((s.model.level ?? 0) > level)
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, SnowmanStackMessage.CompletedWaitBeforeNextRound({ round }))
          assert.deepEqual(s.model.stacked, [])
          assert.equal(s.model.dealt, null)
        }
      }
      assert.ok(climbed)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(SnowmanStackMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      s.send(SnowmanStackMessage.ClickedBack()).emitted(SnowmanStackEvents.RequestedBack())
    })
  ))
