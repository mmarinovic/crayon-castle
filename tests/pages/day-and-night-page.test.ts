import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { PhaseCrayons } from "../../src/constants/day-and-night.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { fitsPhase, makeDayNight } from "../../src/engine/day-and-night.ts"
import { DayAndNightMessage } from "../../src/features/day-and-night/day-and-night-message.ts"
import {
  DayAndNightPageNoDeps,
  SaveDayNight,
  WaitForNightfall
} from "../../src/features/day-and-night/day-and-night-page.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const text = textFor(quietPreferences.language).strings

const saved = (s: Scene): Scene =>
  s.resolve(SaveDayNight, DayAndNightMessage.SucceededSaveDayNight({ droppedOldest: false }))

const startScene = (seed: number) =>
  Story.make(DayAndNightPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Scene = Effect.Success<ReturnType<typeof startScene>>

const colorPhase = (s: Scene): Scene => {
  const round = makeDayNight(s.model.level ?? 1, s.model.seed)
  const crayon = round.crayons[s.model.phase].find((candidate) => fitsPhase(s.model.phase, candidate))
  assert.ok(crayon !== undefined)
  s.send(DayAndNightMessage.PickedCrayon({ color: crayon }))
  round.parts.forEach((part) => {
    s.send(DayAndNightMessage.TappedPart({ part }))
  })
  return s
}

const nightfall = (s: Scene): Scene =>
  s.resolve(WaitForNightfall, DayAndNightMessage.CompletedWaitForNightfall({ seed: s.model.seed }))

test("tapping before picking a crayon asks for one, and the day picture turns to night once colored", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startScene(4)
      s.send(DayAndNightMessage.TappedPart({ part: "sky" }))
      assert.equal(s.model.needCrayon, true)
      colorPhase(s)
      assert.equal(s.model.setting, true)
      assert.equal(s.model.phase, "day")
      s.send(DayAndNightMessage.TappedPart({ part: "sky" }))
      nightfall(s)
      assert.equal(s.model.phase, "night")
      assert.equal(s.model.picked, null)
      assert.equal(s.model.day.length, makeDayNight(1, s.model.seed).parts.length)
    })
  ))

test("coloring the night too finishes with both pictures, then plays again", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startScene(4)
      colorPhase(s)
      nightfall(s)
      colorPhase(s)
      assert.equal(s.model.finished, true)
      assert.equal(s.model.solvedLevel, 1)
      assert.equal(s.model.notice, null)
      saved(s).resolve(Celebrate, Component.noop)
      assert.equal(s.model.notice, text.games["day-and-night"].saved)
      const seed = s.model.seed
      s.send(DayAndNightMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      assert.equal(s.model.phase, "day")
      assert.deepEqual(s.model.night, [])
      assert.notEqual(s.model.seed, seed)
    })
  ))

test("a decoy crayon at night is a miss and isn't picked", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startScene(6)
      s.send(DayAndNightMessage.PickedAge({ band: "7-8" }))
      s.resolve(MarkGameProgress, Component.noop)
      colorPhase(s)
      nightfall(s)
      const round = makeDayNight(s.model.level ?? 1, s.model.seed)
      const decoy = round.crayons.night.find((crayon) => !fitsPhase("night", crayon))
      assert.ok(decoy !== undefined)
      s.send(DayAndNightMessage.PickedCrayon({ color: decoy }))
      assert.equal(s.model.mistakes, 1)
      assert.equal(s.model.missed, decoy)
      assert.equal(s.model.picked, null)
      s.send(DayAndNightMessage.PickedCrayon({ color: PhaseCrayons.night[0] ?? "midnight" }))
      assert.equal(s.model.missed, null)
    })
  ))

test("two clean days and nights climb a level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startScene(9)
      colorPhase(s)
      nightfall(s)
      colorPhase(s)
      saved(s).resolve(Celebrate, Component.noop).send(DayAndNightMessage.ClickedAgain())
      colorPhase(s)
      nightfall(s)
      colorPhase(s)
      assert.deepEqual(s.pending.find((pending) => pending.command.name === "games/MarkGameProgress")?.command.args, {
        game: "day-and-night",
        mark: levelMark(2)
      })
      saved(s).resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 2)
    })
  ))

test("a full gallery says so after the finished pair is saved", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startScene(5)
      colorPhase(s)
      nightfall(s)
      colorPhase(s)
      s.resolve(SaveDayNight, DayAndNightMessage.SucceededSaveDayNight({ droppedOldest: true })).resolve(
        Celebrate,
        Component.noop
      )
      assert.equal(s.model.notice, text.ui.galleryFull)
    })
  ))
