import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { AppConfig } from "../../src/config.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { LetterPaintEvents, LetterPaintMessage } from "../../src/features/letter-paint/letter-paint-message.ts"
import {
  LetterPaintPageNoDeps,
  WaitBeforeAsk,
  WaitBeforeNextRound,
  answerOf,
  roundFor
} from "../../src/features/letter-paint/letter-paint-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.letterPaint

const start = (seed: number, language: "en" | "hr") =>
  Story.make(LetterPaintPageNoDeps, { preferences: { ...quietPreferences, voice: true, language } }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Letters = Effect.Success<ReturnType<typeof start>>

const heard = (s: Letters): string | undefined => {
  const said = s.pending
    .map((entry) => entry.command.args)
    .find((args): args is { words: string } => typeof args === "object" && args !== null && "words" in args)
  if (said !== undefined) {
    s.resolve(SpeakWords, Component.noop)
  }
  return said?.words
}

const asked = (s: Letters) => {
  s.resolve(WaitBeforeAsk, LetterPaintMessage.CompletedWaitBeforeAsk({ seed: s.model.seed }))
  return heard(s)
}

const roundOf = (s: Letters, language: "en" | "hr") =>
  roundFor(language, s.model.shown ?? 1, s.model.seed, s.model.painted)

test("Let's go asks for a color that starts with the letter", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(3, "hr")
      s.send(LetterPaintMessage.TappedCrayon({ color: "red" }))
      assert.equal(s.model.mistakes, 0)
      s.send(LetterPaintMessage.ClickedListen())
      const round = roundOf(s, "hr")
      assert.equal(heard(s), `Koja boja počinje slovom ${round.letter}?`)
      assert.equal(round.crayons.length, 3)
    })
  ))

test("a crayon with another first letter is a mistake that says its own letter", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(8, "hr")
      s.send(LetterPaintMessage.ClickedListen())
      heard(s)
      const round = roundOf(s, "hr")
      const wrong = round.crayons.find((color) => color !== answerOf("hr", round))
      assert.ok(wrong === "yellow" || wrong !== undefined)
      s.send(LetterPaintMessage.TappedCrayon({ color: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong)
      assert.match(heard(s) ?? "", /počinje slovom .+\. Probaj drugu bojicu!$/)
    })
  ))

test("painting every letter with its color fills the session, and the finished letters are kept", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(21, "en")
      s.send(LetterPaintMessage.ClickedListen())
      heard(s)
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const current = roundOf(s, "en")
        const answer = answerOf("en", current)
        assert.ok(answer !== undefined)
        s.send(LetterPaintMessage.TappedCrayon({ color: answer }))
        assert.equal(s.model.solved, true)
        assert.match(heard(s) ?? "", / starts with /)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, LetterPaintMessage.CompletedWaitBeforeNextRound({ round }))
          assert.match(asked(s) ?? "", /^Which color starts with /)
        }
      }
      assert.equal(s.model.finished, true)
      assert.equal(s.model.painted.length, config.roundsPerSession)
      assert.equal(new Set(s.model.painted.map((painted) => painted.letter)).size, config.roundsPerSession)
      s.resolve(Celebrate, Component.noop)
      s.send(LetterPaintMessage.ClickedAgain())
      asked(s)
      assert.deepEqual(s.model.painted, [])
      s.send(LetterPaintMessage.ClickedBack()).emitted(LetterPaintEvents.RequestedBack())
    })
  ))

test("an older age starts with more crayons", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(5, "en")
      s.send(LetterPaintMessage.PickedAge({ band: "5-6" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "letter-paint", mark: levelMark(2) })
      s.resolve(MarkGameProgress, Component.noop)
      asked(s)
      assert.equal(s.model.shown, 2)
      assert.equal(roundOf(s, "en").crayons.length, 4)
    })
  ))

test("a crayon tapped before the delayed question plays keeps the question quiet", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(5, "en")
      s.send(LetterPaintMessage.PickedAge({ band: "3-4" }))
      s.resolve(MarkGameProgress, Component.noop)
      const seed = s.model.seed
      const answer = answerOf("en", roundOf(s, "en"))
      assert.ok(answer !== undefined)
      s.send(LetterPaintMessage.TappedCrayon({ color: answer }))
      heard(s)
      if (s.model.bumped) {
        s.resolve(MarkGameProgress, Component.noop)
      }
      s.resolve(WaitBeforeAsk, LetterPaintMessage.CompletedWaitBeforeAsk({ seed }))
      assert.equal(heard(s), undefined)
      s.resolve(WaitBeforeNextRound, LetterPaintMessage.CompletedWaitBeforeNextRound({ round: 1 }))
      asked(s)
    })
  ))
