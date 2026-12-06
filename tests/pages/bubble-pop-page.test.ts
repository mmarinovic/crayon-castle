import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { bubbleFits, makeBubbleRound } from "../../src/engine/bubble-pop.ts"
import {
  BubblePopEvents,
  BubblePopMessage,
  BubblePopPageNoDeps,
  WaitBeforeNextRound
} from "../../src/features/bubble-pop/bubble-pop-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.bubblePop

const startBubbles = (seed: number) =>
  Story.make(BubblePopPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Bubbles = Effect.Success<ReturnType<typeof startBubbles>>

const roundOf = (s: Bubbles) => makeBubbleRound(s.model.level ?? 1, s.model.seed)

const popAll = (s: Bubbles): Bubbles => {
  for (const bubble of roundOf(s).bubbles) {
    if (!s.model.solved && bubbleFits(roundOf(s), s.model.popped, bubble.id)) {
      s.send(BubblePopMessage.TappedBubble({ bubble: bubble.id }))
    }
  }
  return s
}

const nextRound = (s: Bubbles): Bubbles =>
  s.resolve(WaitBeforeNextRound, BubblePopMessage.CompletedWaitBeforeNextRound({ round: s.model.round }))

test("a clean session pops every called bubble, climbs and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBubbles(4)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        popAll(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          nextRound(s)
          assert.deepEqual(s.model.popped, [])
        }
      }
      assert.equal(s.model.level, 3)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(BubblePopMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      s.send(BubblePopMessage.ClickedBack()).emitted(BubblePopEvents.RequestedBack())
    })
  ))

test("a bubble of another color is a mistake and stays", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBubbles(9)
      const round = roundOf(s)
      const wrong = round.bubbles.find((bubble) => bubble.color !== round.target)
      assert.ok(wrong !== undefined)
      s.send(BubblePopMessage.TappedBubble({ bubble: wrong.id }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong.id)
      assert.deepEqual(s.model.popped, [])
      popAll(s)
      assert.equal(s.model.solved, true)
      nextRound(s)
    })
  ))

test("picking an age starts that band's level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startBubbles(7)
      s.send(BubblePopMessage.PickedAge({ band: "5-6" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "bubble-pop", mark: levelMark(3) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 3)
      assert.notEqual(s.model.seed, 7)
    })
  ))
