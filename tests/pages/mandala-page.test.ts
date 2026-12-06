import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { makeMandala } from "../../src/engine/mandala.ts"
import { MandalaMessage } from "../../src/features/mandala/mandala-message.ts"
import { FinishMandala, MandalaPageNoDeps, WaitForReveal } from "../../src/features/mandala/mandala-page.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const text = textFor(quietPreferences.language).strings

const nameOf = (args: unknown): string => Schema.decodeUnknownSync(Schema.Struct({ name: Schema.String }))(args).name

const startMandala = (seed: number) =>
  Story.make(MandalaPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Board = Effect.Success<ReturnType<typeof startMandala>>

const colorAll = (s: Board): Board => {
  const mandala = makeMandala(s.model.level ?? 1, s.model.seed)
  mandala.areas.forEach((_, area) => {
    s.send(MandalaMessage.TappedArea({ area }))
  })
  return s
}

const settle = (s: Board): Board =>
  s
    .resolve(FinishMandala, MandalaMessage.SucceededFinishMandala({ droppedOldest: false }))
    .resolve(WaitForReveal, MandalaMessage.CompletedWaitForReveal({ seed: s.model.seed }))
    .resolve(Celebrate, Component.noop)

test("a tap colors one area with the picked crayon, and tapping again recolors it", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMandala(3)
      s.send(MandalaMessage.PickedCrayon({ color: "teal" }))
      s.send(MandalaMessage.TappedArea({ area: 0 }))
      assert.equal(s.model.fills[0], "teal")
      s.send(MandalaMessage.PickedCrayon({ color: "gold" })).send(MandalaMessage.TappedArea({ area: 0 }))
      assert.equal(s.model.fills[0], "gold")
      assert.equal(s.model.finished, false)
      s.send(MandalaMessage.PickedCrayon({ color: "not-a-color" }))
      assert.equal(s.model.picked, "gold")
      s.send(MandalaMessage.TappedArea({ area: 99 }))
      assert.equal(s.model.strokes, 2)
    })
  ))

test("coloring every area reveals the mandala, saves it to the gallery and opens the finish card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMandala(3)
      colorAll(s)
      assert.equal(s.model.finished, true)
      assert.equal(s.model.cardOpen, false)
      assert.equal(nameOf(s.pending[0]?.command.args), text.apps.mandala.name)
      settle(s)
      assert.equal(s.model.cardOpen, true)
      assert.equal(s.model.notice, text.games.mandala.saved)
      const finishedAt = s.model.strokes
      s.send(MandalaMessage.TappedArea({ area: 0 }))
      assert.equal(s.model.strokes, finishedAt)
      const seed = s.model.seed
      s.send(MandalaMessage.ClickedNewMandala())
      assert.notEqual(s.model.seed, seed)
      assert.deepEqual(s.model.fills, [])
      assert.equal(s.model.finished, false)
    })
  ))

test("two finished mandalas climb a level, and a full gallery says so", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMandala(8)
      colorAll(s)
      settle(s)
      s.send(MandalaMessage.ClickedNewMandala())
      colorAll(s)
      assert.deepEqual(s.pending.find((pending) => pending.command.name === "games/MarkGameProgress")?.command.args, {
        game: "mandala",
        mark: levelMark(2)
      })
      s.resolve(FinishMandala, MandalaMessage.SucceededFinishMandala({ droppedOldest: true }))
      s.resolve(WaitForReveal, MandalaMessage.CompletedWaitForReveal({ seed: s.model.seed }))
      s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 2)
      assert.equal(s.model.bumped, true)
      assert.equal(s.model.notice, text.ui.galleryFull)
    })
  ))

test("a failed save still finishes, and says saving isn't available", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMandala(5)
      colorAll(s)
      s.resolve(FinishMandala, MandalaMessage.FailedFinishMandala())
      assert.equal(s.model.notice, text.ui.saveUnavailable)
      s.resolve(WaitForReveal, MandalaMessage.CompletedWaitForReveal({ seed: s.model.seed }))
      s.resolve(Celebrate, Component.noop)
      assert.equal(s.model.cardOpen, true)
    })
  ))
