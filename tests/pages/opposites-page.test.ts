import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { AppConfig } from "../../src/config.ts"
import { OppositePoles } from "../../src/constants/opposites.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeOppositesRound, oppositesLevel } from "../../src/engine/opposites.ts"
import { OppositesEvents, OppositesMessage } from "../../src/features/opposites/opposites-message.ts"
import { OppositesPageNoDeps, WaitBeforeAsk, WaitBeforeNextRound } from "../../src/features/opposites/opposites-page.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.opposites
const asks = textFor("hr").strings.games.opposites.asks
const these = textFor("hr").strings.games.opposites.these

const start = (seed: number) =>
  Story.make(OppositesPageNoDeps, { preferences: { ...quietPreferences, voice: true, language: "hr" } }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Pairs = Effect.Success<ReturnType<typeof start>>

const heard = (s: Pairs): string | undefined => {
  const said = s.pending
    .map((entry) => entry.command.args)
    .find((args): args is { words: string } => typeof args === "object" && args !== null && "words" in args)
  if (said !== undefined) {
    s.resolve(SpeakWords, Component.noop)
  }
  return said?.words
}

const asked = (s: Pairs) => {
  s.resolve(WaitBeforeAsk, OppositesMessage.CompletedWaitBeforeAsk({ seed: s.model.seed }))
  return heard(s)
}

const roundOf = (s: Pairs) => makeOppositesRound(s.model.shown ?? 1, s.model.seed, s.model.recent)

test("Let's go asks the question out loud", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(2)
      s.send(OppositesMessage.TappedPicture({ index: 0 }))
      assert.equal(s.model.mistakes, 0)
      s.send(OppositesMessage.ClickedListen())
      assert.equal(heard(s), asks[roundOf(s).ask])
    })
  ))

test("the wrong picture is a mistake that names what it shows and asks again, and a whole session climbs and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(6)
      s.send(OppositesMessage.ClickedListen())
      heard(s)
      const first = roundOf(s)
      s.send(OppositesMessage.TappedPicture({ index: 1 - first.answer }))
      assert.equal(s.model.mistakes, 1)
      const other =
        first.ask === OppositePoles[first.kind][0] ? OppositePoles[first.kind][1] : OppositePoles[first.kind][0]
      assert.equal(heard(s), `${these[other]} ${asks[first.ask]}`)
      const kinds: Array<string> = []
      for (let round = 1; round <= config.roundsPerSession; round++) {
        kinds.push(roundOf(s).kind)
        s.send(OppositesMessage.TappedPicture({ index: roundOf(s).answer }))
        assert.equal(s.model.solved, true)
        assert.match(heard(s) ?? "", /su suprotnosti\.$/)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, OppositesMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(asked(s), asks[roundOf(s).ask])
        }
      }
      kinds.slice(1).forEach((kind, index) => assert.notEqual(kind, kinds[index]))
      assert.ok((s.model.level ?? 1) > 1)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(OppositesMessage.ClickedAgain())
      asked(s)
      assert.equal(s.model.round, 0)
      s.send(OppositesMessage.ClickedBack()).emitted(OppositesEvents.RequestedBack())
    })
  ))

test("an older age starts where the pictures differ less, and a tap before the question keeps it quiet", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(5)
      s.send(OppositesMessage.PickedAge({ band: "7-8" }))
      assert.deepEqual(s.pending[0]?.command.args, { game: "opposites", mark: levelMark(4) })
      s.resolve(MarkGameProgress, Component.noop)
      const seed = s.model.seed
      s.send(OppositesMessage.TappedPicture({ index: 1 - roundOf(s).answer }))
      heard(s)
      s.resolve(WaitBeforeAsk, OppositesMessage.CompletedWaitBeforeAsk({ seed }))
      assert.equal(heard(s), undefined)
      assert.equal(s.model.shown, 4)
      assert.ok(oppositesLevel(4).gap < oppositesLevel(1).gap)
    })
  ))
