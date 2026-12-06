import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { AppConfig } from "../../src/config.ts"
import type { ColorWord } from "../../src/constants/color-names.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeColorWordsRound } from "../../src/engine/color-words.ts"
import { ColorWordsEvents, ColorWordsMessage } from "../../src/features/color-words/color-words-message.ts"
import {
  ColorWordsPageNoDeps,
  WaitBeforeAsk,
  WaitBeforeNextRound
} from "../../src/features/color-words/color-words-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.colorWords

const start = (seed: number, language: "en" | "hr" = "en") =>
  Story.make(ColorWordsPageNoDeps, { preferences: { ...quietPreferences, voice: true, language } }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Words = Effect.Success<ReturnType<typeof start>>

const roundOf = (s: Words) => makeColorWordsRound(s.model.shown ?? 1, s.model.seed, s.model.recent)

const heard = (s: Words): { readonly words: string; readonly language: string } | undefined => {
  const said = s.pending
    .map((entry) => entry.command.args)
    .find(
      (args): args is { words: string; language: string } =>
        typeof args === "object" && args !== null && "words" in args
    )
  if (said !== undefined) {
    s.resolve(SpeakWords, Component.noop)
  }
  return said === undefined ? undefined : { words: said.words, language: said.language }
}

const asked = (s: Words) => {
  s.resolve(WaitBeforeAsk, ColorWordsMessage.CompletedWaitBeforeAsk({ seed: s.model.seed }))
  return heard(s)
}

test("the game waits for Let's go, then asks for a color in the app's language", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(7)
      assert.equal(s.model.shown, null)
      s.send(ColorWordsMessage.TappedColor({ color: "red" }))
      assert.equal(s.model.mistakes, 0)
      s.send(ColorWordsMessage.ClickedListen())
      assert.equal(s.model.shown, 1)
      assert.deepEqual(heard(s), { words: `Find ${roundOf(s).target}!`, language: "en" })
    })
  ))

test("the second language asks with the Croatian word in a Croatian voice, then says the English one", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(9)
      s.send(ColorWordsMessage.ClickedListen())
      heard(s)
      s.send(ColorWordsMessage.PickedSecondLanguage({ second: true }))
      assert.equal(s.model.second, true)
      const target = roundOf(s).target
      const croatian: Record<ColorWord, string> = {
        red: "crvena",
        orange: "narančasta",
        yellow: "žuta",
        green: "zelena",
        blue: "plava",
        purple: "ljubičasta",
        pink: "ružičasta",
        brown: "smeđa",
        black: "crna",
        gray: "siva"
      }
      assert.deepEqual(heard(s), { words: croatian[target], language: "hr" })
      s.send(ColorWordsMessage.TappedColor({ color: target }))
      assert.equal(s.model.solved, true)
      assert.deepEqual(heard(s), { words: target, language: "en" })
      s.resolve(WaitBeforeNextRound, ColorWordsMessage.CompletedWaitBeforeNextRound({ round: 1 }))
      assert.equal(asked(s)?.language, "hr")
    })
  ))

test("a Croatian app asks in English when the second language is on", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(4, "hr")
      s.send(ColorWordsMessage.PickedSecondLanguage({ second: true }))
      s.send(ColorWordsMessage.ClickedListen())
      assert.deepEqual(heard(s), { words: roundOf(s).target, language: "en" })
    })
  ))

test("a wrong color is a mistake that names the tapped color, and a full session finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(11)
      s.send(ColorWordsMessage.ClickedListen())
      heard(s)
      const wrong = roundOf(s).choices.find((color) => color !== roundOf(s).target)
      assert.ok(wrong !== undefined)
      s.send(ColorWordsMessage.TappedColor({ color: wrong }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, wrong)
      assert.deepEqual(heard(s), { words: `That's ${wrong}. Find ${roundOf(s).target}!`, language: "en" })
      const targets = new Set<string>()
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const target = roundOf(s).target
        targets.add(target)
        s.send(ColorWordsMessage.TappedColor({ color: target }))
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, ColorWordsMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(s.model.solved, false)
          assert.equal(asked(s)?.words, `Find ${roundOf(s).target}!`)
        }
      }
      assert.ok(targets.size > 1)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(ColorWordsMessage.ClickedAgain())
      asked(s)
      assert.equal(s.model.round, 0)
      assert.deepEqual(s.model.recent, [])
      s.send(ColorWordsMessage.ClickedBack()).emitted(ColorWordsEvents.RequestedBack())
    })
  ))

test("picking an age starts that band's level and asks right away", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(7)
      s.send(ColorWordsMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "color-words", mark: levelMark(4) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 4)
      assert.equal(s.model.shown, 4)
      assert.equal(roundOf(s).choices.length, 4)
      assert.equal(asked(s)?.language, "en")
    })
  ))

test("a color tapped before the delayed question plays keeps the question quiet", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(5)
      s.send(ColorWordsMessage.ClickedListen())
      heard(s)
      const solve = () => {
        s.send(ColorWordsMessage.TappedColor({ color: roundOf(s).target }))
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
      }
      solve()
      s.resolve(WaitBeforeNextRound, ColorWordsMessage.CompletedWaitBeforeNextRound({ round: 1 }))
      const seed = s.model.seed
      solve()
      assert.equal(s.model.solved, true)
      s.resolve(WaitBeforeAsk, ColorWordsMessage.CompletedWaitBeforeAsk({ seed }))
      assert.equal(heard(s), undefined)
      s.resolve(WaitBeforeNextRound, ColorWordsMessage.CompletedWaitBeforeNextRound({ round: 2 }))
      const wrong = roundOf(s).choices.find((color) => color !== roundOf(s).target)
      assert.ok(wrong !== undefined)
      s.send(ColorWordsMessage.TappedColor({ color: wrong }))
      assert.equal(heard(s)?.words, `That's ${wrong}. Find ${roundOf(s).target}!`)
      s.resolve(WaitBeforeAsk, ColorWordsMessage.CompletedWaitBeforeAsk({ seed: s.model.seed }))
      assert.equal(heard(s), undefined)
    })
  ))
