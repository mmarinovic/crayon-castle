import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { ClearToy, FinishToyArt, SaveToyArt, UndoToy } from "../../src/commands/paint-toys.ts"
import { PrintImage } from "../../src/commands/print-image.ts"
import { nextSeed } from "../../src/engine/random.ts"
import { BubblePrintPage } from "../../src/features/bubble-print/bubble-print-page.ts"
import { BubblePrintMessage } from "../../src/features/bubble-print/bubble-print-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const open = (seed: number) =>
  Story.make(BubblePrintPage, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("hostFeatures", { canSave: true, canPrint: true }))
  )

test("blowing bubbles counts prints and a new wand or color is used next", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      assert.equal(s.model.seed, 5)
      assert.equal(s.model.wand, "big")
      assert.equal(s.model.strokes, 0)
      s.send(BubblePrintMessage.PickedWand({ wand: "foam" }))
      assert.equal(s.model.wand, "foam")
      s.send(BubblePrintMessage.PickedCrayon({ ink: "#43a047" }))
      assert.equal(s.model.ink, "#43a047")
      s.send(BubblePrintMessage.ChangedToy({ undoable: 2, strokes: 2, ready: true }))
      assert.equal(s.model.strokes, 2)
      assert.equal(s.model.undoable, 2)
      s.send(BubblePrintMessage.ClickedUndo()).resolve(UndoToy, Component.noop)
    })
  ))

test("I'm done keeps a blank paper waiting and saves a painted one", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      s.send(BubblePrintMessage.ClickedDone())
      assert.equal(s.model.finishedOpen, false)
      s.send(BubblePrintMessage.ChangedToy({ undoable: 1, strokes: 1, ready: true }))
      s.send(BubblePrintMessage.ClickedDone()).resolve(FinishToyArt, {
        image: "data:image/png;base64,AAAA",
        droppedOldest: false
      })
      assert.equal(s.model.finishedOpen, true)
      assert.equal(s.model.finished, "data:image/png;base64,AAAA")
      s.resolve(Celebrate, Component.noop)
      s.send(BubblePrintMessage.ClickedSaveArt()).resolve(SaveToyArt, undefined)
      assert.notEqual(s.model.notice, null)
      s.send(BubblePrintMessage.ClickedPrintArt()).resolve(PrintImage, Component.noop)
      s.send(BubblePrintMessage.ClickedNewPaper()).resolve(ClearToy, Component.noop)
      assert.equal(s.model.finishedOpen, false)
      assert.equal(s.model.finished, null)
      assert.equal(s.model.seed, nextSeed(5))
    })
  ))

test("a full gallery says the oldest picture made room, and keep painting goes back to the paper", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(9)
      s.send(BubblePrintMessage.ChangedToy({ undoable: 3, strokes: 3, ready: true }))
      s.send(BubblePrintMessage.ClickedDone()).resolve(FinishToyArt, {
        image: "data:image/png;base64,BBBB",
        droppedOldest: true
      })
      assert.notEqual(s.model.notice, null)
      s.resolve(Celebrate, Component.noop)
      s.send(BubblePrintMessage.ClickedKeepPainting())
      assert.equal(s.model.finishedOpen, false)
      assert.equal(s.model.notice, null)
    })
  ))

test("start over asks first and then clears the paper", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      s.send(BubblePrintMessage.ChangedToy({ undoable: 4, strokes: 4, ready: true }))
      s.send(BubblePrintMessage.ClickedStartOver())
      assert.equal(s.model.startOverOpen, true)
      s.send(BubblePrintMessage.RequestedCloseStartOver())
      assert.equal(s.model.startOverOpen, false)
      s.send(BubblePrintMessage.ClickedStartOver()).send(BubblePrintMessage.ClickedConfirmStartOver())
      assert.equal(s.model.startOverOpen, false)
      s.resolve(ClearToy, Component.noop)
    })
  ))
