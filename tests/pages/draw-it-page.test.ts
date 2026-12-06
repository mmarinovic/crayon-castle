import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Duration, Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { ClearPad, DrawingNotSaved, FinishPadDrawing } from "../../src/commands/symmetry-pad.ts"
import { AppConfig } from "../../src/config.ts"
import { DrawItPageNoDeps, currentPrompt } from "../../src/features/draw-it/draw-it-page.ts"
import { DrawItEvents, DrawItMessage } from "../../src/features/draw-it/draw-it-message.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.drawIt
const strings = textFor(quietPreferences.language).strings.games["draw-it"]

const start = (seed: number, voice = false) =>
  Story.make(DrawItPageNoDeps, { preferences: { ...quietPreferences, voice } }).pipe(
    Effect.map((s) =>
      s.loaded("progress", []).loaded("hostFeatures", { canSave: true, canPrint: true }).pipe(rolled(seed))
    )
  )

type Run = Effect.Success<ReturnType<typeof start>>

const drawAndFinish = (s: Run): Run => {
  const prompt = currentPrompt(s.model, [])
  s.send(DrawItMessage.ChangedPad({ undoable: 3, strokes: 3 }))
  s.send(DrawItMessage.ClickedDone())
  assert.deepEqual(s.pending[0]?.command.args, { pictureId: "draw-it", name: strings.prompts[prompt.id] })
  s.resolve(FinishPadDrawing, { image: "data:image/png;base64,AA", droppedOldest: false })
  assert.equal(s.model.framed, true)
  assert.equal(s.model.recent.at(-1), prompt.id)
  assert.equal(currentPrompt(s.model, []).id, prompt.id)
  if (s.model.bumped) {
    s.resolve(MarkGameProgress, Component.noop)
  }
  s.resolve(Celebrate, Component.noop)
  return s
}

test("each finished drawing is framed, saved under its name and counted, and the session ends with a card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(12)
      const drawn: Array<string> = []
      for (let round = 1; round <= config.roundsPerSession; round++) {
        drawn.push(currentPrompt(s.model, []).id)
        drawAndFinish(s)
        assert.equal(s.model.round, round)
        s.send(DrawItMessage.ClickedNext())
        if (round < config.roundsPerSession) {
          s.resolve(ClearPad, Component.noop)
          assert.equal(s.model.framed, false)
          assert.notEqual(currentPrompt(s.model, []).id, drawn.at(-1))
        }
      }
      assert.equal(s.model.finished, true)
      s.send(DrawItMessage.ClickedBack()).emitted(DrawItEvents.RequestedBack())
    })
  ))

test("keeping on drawing saves again without counting the same drawing twice", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(5)
      drawAndFinish(s)
      s.send(DrawItMessage.ClickedKeepDrawing())
      assert.equal(s.model.framed, false)
      s.send(DrawItMessage.ClickedDone())
      s.resolve(FinishPadDrawing, { image: "data:image/png;base64,AB", droppedOldest: true })
      assert.equal(s.model.round, 1)
      assert.equal(s.model.notice, textFor(quietPreferences.language).strings.ui.galleryFull)
      s.send(DrawItMessage.ClickedNext()).resolve(ClearPad, Component.noop)
      s.send(DrawItMessage.ClickedDone()).fail(FinishPadDrawing, new DrawingNotSaved())
      assert.equal(s.model.framed, false)
      assert.equal(s.model.notice, textFor(quietPreferences.language).strings.ui.saveUnavailable)
    })
  ))

test("with the voice on, each new prompt is spoken", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(7, true)
      const prompt = currentPrompt(s.model, [])
      assert.deepEqual(s.pending[0]?.command.args, {
        words: `Draw ${strings.prompts[prompt.id]}!`,
        language: quietPreferences.language,
        delay: Duration.millis(config.speakDelayMs)
      })
      s.resolve(SpeakWords, Component.noop)
    })
  ))
