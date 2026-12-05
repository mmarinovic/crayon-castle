import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { nextSeed } from "../../src/engine/random.ts"
import { ShadowPuppetsPageNoDeps, WaitNext, WaitSlow } from "../../src/features/shadow-puppets/shadow-puppets-page.ts"
import { ShadowPuppetsEvents, ShadowPuppetsMessage } from "../../src/features/shadow-puppets/shadow-puppets-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.shadowPuppets
const props = { preferences: quietPreferences }
const Choices = ["0", "1", "2", "3", "4", "5", "6", "7"]

const startStage = (seed: number) =>
  Story.make(ShadowPuppetsPageNoDeps, props).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []).loaded("voice", false))
  )

type Stage = Effect.Success<ReturnType<typeof startStage>>

const isRight = (s: Stage, answer: string): boolean => {
  const probe = Story.start(ShadowPuppetsPageNoDeps, props).given(s.model, { progress: [], voice: false })
  probe.send(ShadowPuppetsMessage.ClickedAnswer({ answer }))
  return probe.model.mistakes === 0
}

const rightAnswer = (s: Stage): string => Choices.find((answer) => isRight(s, answer)) ?? "0"

const wrongAnswer = (s: Stage): string => Choices.find((answer) => !isRight(s, answer)) ?? "0"

const answer = (s: Stage, choice: string): Stage =>
  s
    .send(ShadowPuppetsMessage.ClickedAnswer({ answer: choice }))
    .resolve(MarkGameProgress, Component.noop)
    .resolve(Celebrate, Component.noop)
    .resolve(WaitSlow, ShadowPuppetsMessage.CompletedWait({ count: s.model.count, step: "slow" }))

const nextChallenge = (s: Stage): Stage =>
  s
    .resolve(WaitNext, ShadowPuppetsMessage.CompletedWait({ count: s.model.count, step: "next" }))
    .resolve(MarkGameProgress, Component.noop)
    .keepPending(WaitSlow)

const playAt = (s: Stage, band: "3-4" | "5-6" | "7-8"): Stage =>
  s
    .send(ShadowPuppetsMessage.PickedAge({ band }))
    .send(ShadowPuppetsMessage.ClickedPlay())
    .resolve(MarkGameProgress, Component.noop)
    .keepPending(WaitSlow)

const settleSlow = (s: Stage): Stage =>
  s.resolve(WaitSlow, ShadowPuppetsMessage.CompletedWait({ count: s.model.count, step: "slow" }))

test("play deals the first challenge from the rolled seed at the picked age", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startStage(7)
      assert.equal(s.model.phase, "ready")
      playAt(s, "7-8")
      assert.equal(s.model.phase, "playing")
      assert.equal(s.model.level, 7)
      assert.equal(s.model.seed, nextSeed(7))
      assert.equal(s.model.played, 0)
      settleSlow(s)
    })
  ))

test("two right answers in a row climb to the next level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startStage(7)
      playAt(s, "7-8")
      answer(s, rightAnswer(s))
      assert.equal(s.model.solved, true)
      assert.equal(s.model.level, 7)
      const first = s.model.seed
      nextChallenge(s)
      assert.notEqual(s.model.seed, first)
      answer(s, rightAnswer(s))
      assert.equal(s.model.level, 8)
      assert.equal(s.model.change, "up")
      nextChallenge(s)
      assert.equal(s.model.solved, false)
      settleSlow(s)
    })
  ))

test("a wrong answer counts a mistake and still ends the challenge with the reason", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startStage(11)
      playAt(s, "7-8")
      const wrong = wrongAnswer(s)
      answer(s, wrong)
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.answer, wrong)
      assert.equal(s.model.solved, true)
      assert.equal(s.model.struggles, 1)
      nextChallenge(s)
      assert.equal(s.model.mistakes, 0)
      settleSlow(s)
    })
  ))

test("a full session ends with a celebration, Next deals a new one and Back leaves", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startStage(7)
      playAt(s, "7-8")
      const seeds = new Set<number>()
      for (let round = 1; round <= config.challengesPerSession; round++) {
        seeds.add(s.model.seed)
        answer(s, round % 2 === 0 ? wrongAnswer(s) : rightAnswer(s))
        assert.equal(s.model.played, round)
        if (round < config.challengesPerSession) {
          nextChallenge(s)
        }
      }
      assert.equal(seeds.size, config.challengesPerSession)
      s.resolve(WaitNext, ShadowPuppetsMessage.CompletedWait({ count: s.model.count, step: "next" }))
      assert.equal(s.model.phase, "done")
      s.resolve(Celebrate, Component.noop)
      s.send(ShadowPuppetsMessage.ClickedNext()).resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.phase, "playing")
      assert.equal(s.model.played, 0)
      assert.ok(!seeds.has(s.model.seed))
      settleSlow(s)
      s.send(ShadowPuppetsMessage.ClickedBack()).emitted(ShadowPuppetsEvents.RequestedBack())
    })
  ))
