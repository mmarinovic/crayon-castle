import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { PrintImage } from "../../src/commands/print-image.ts"
import {
  ClearPad,
  DrawingNotSaved,
  FinishPadDrawing,
  SavePadDrawing,
  UndoPadStroke
} from "../../src/commands/symmetry-pad.ts"
import { SaveFailed } from "../../src/domain/errors.ts"
import { KaleidoscopeMessage, KaleidoscopePage } from "../../src/features/kaleidoscope/kaleidoscope-page.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const ui = textFor(quietPreferences.language).strings.ui

const startPad = Story.make(KaleidoscopePage, { preferences: quietPreferences }).pipe(
  Effect.map((s) => s.loaded("hostFeatures", { canSave: true, canPrint: true }))
)

test("picking slices, rainbow and a crayon closes the drawer, and a crayon turns the rainbow off", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPad
      s.send(KaleidoscopeMessage.OpenedDrawer({ drawer: "tools" }))
      assert.equal(s.model.drawer, "tools")
      s.send(KaleidoscopeMessage.PickedSlices({ slices: 8 }))
      assert.equal(s.model.slices, 8)
      assert.equal(s.model.drawer, null)
      s.send(KaleidoscopeMessage.ToggledRainbow())
      assert.equal(s.model.rainbow, true)
      s.send(KaleidoscopeMessage.PickedCrayon({ ink: "#E63946" }))
      assert.equal(s.model.rainbow, false)
      assert.equal(s.model.ink, "#E63946")
    })
  ))

test("undo asks the pad to take back a stroke, and start over clears only once confirmed", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPad
      s.send(KaleidoscopeMessage.ChangedPad({ undoable: 2, strokes: 2 }))
      s.send(KaleidoscopeMessage.ClickedUndo()).expectExact(UndoPadStroke).resolve(UndoPadStroke, Component.noop)
      s.send(KaleidoscopeMessage.ClickedStartOver())
      assert.equal(s.model.startOverOpen, true)
      s.send(KaleidoscopeMessage.RequestedCloseStartOver()).expectNone()
      assert.equal(s.model.startOverOpen, false)
      s.send(KaleidoscopeMessage.ClickedStartOver()).send(KaleidoscopeMessage.ClickedConfirmStartOver())
      assert.equal(s.model.startOverOpen, false)
      s.expectExact(ClearPad).resolve(ClearPad, Component.noop)
    })
  ))

test("finishing a drawing shows it, celebrates, and lets it be saved, printed and drawn again", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPad
      s.send(KaleidoscopeMessage.ClickedDone())
      assert.deepEqual(s.pending[0]?.command.args, {
        pictureId: "kaleidoscope",
        name: textFor(quietPreferences.language).strings.apps.kaleidoscope.name
      })
      s.resolve(FinishPadDrawing, { image: "data:image/png;base64,AA", droppedOldest: true })
      assert.equal(s.model.finishedOpen, true)
      assert.equal(s.model.finished, "data:image/png;base64,AA")
      assert.equal(s.model.notice, ui.galleryFull)
      s.resolve(Celebrate, Component.noop)
      s.send(KaleidoscopeMessage.ClickedSaveDrawing()).resolve(SavePadDrawing, undefined)
      assert.equal(s.model.notice, ui.saved)
      s.send(KaleidoscopeMessage.ClickedSaveDrawing()).fail(SavePadDrawing, new SaveFailed({ reason: "busy" }))
      assert.equal(s.model.notice, ui.saveBusy)
      s.send(KaleidoscopeMessage.ClickedPrintDrawing()).resolve(PrintImage, Component.noop)
      s.send(KaleidoscopeMessage.ClickedDrawAgain())
      assert.equal(s.model.finishedOpen, false)
      assert.equal(s.model.notice, null)
      s.resolve(ClearPad, Component.noop)
    })
  ))

test("a drawing that can't be kept says saving isn't available and printing does nothing", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startPad
      s.send(KaleidoscopeMessage.ClickedDone()).fail(FinishPadDrawing, new DrawingNotSaved())
      assert.equal(s.model.notice, ui.saveUnavailable)
      assert.equal(s.model.finishedOpen, false)
      s.send(KaleidoscopeMessage.ClickedPrintDrawing()).expectNone()
    })
  ))
