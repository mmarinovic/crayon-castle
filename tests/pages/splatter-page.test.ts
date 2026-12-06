import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { ClearToy, FinishToyArt, SaveToyArt, UndoToy } from "../../src/commands/paint-toys.ts"
import { PrintImage } from "../../src/commands/print-image.ts"
import { nextSeed } from "../../src/engine/random.ts"
import { SplatterPage } from "../../src/features/splatter/splatter-page.ts"
import { SplatterMessage } from "../../src/features/splatter/splatter-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const open = (seed: number) =>
  Story.make(SplatterPage, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("hostFeatures", { canSave: true, canPrint: true }))
  )

test("flicking paint counts splashes and a new brush or color is used next", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      assert.equal(s.model.seed, 5)
      assert.equal(s.model.brush, "flick")
      assert.equal(s.model.strokes, 0)
      s.send(SplatterMessage.PickedBrush({ brush: "mist" }))
      assert.equal(s.model.brush, "mist")
      s.send(SplatterMessage.PickedCrayon({ ink: "#43a047" }))
      assert.equal(s.model.ink, "#43a047")
      s.send(SplatterMessage.ChangedToy({ undoable: 2, strokes: 2, ready: true }))
      assert.equal(s.model.strokes, 2)
      assert.equal(s.model.undoable, 2)
      s.send(SplatterMessage.ClickedUndo()).resolve(UndoToy, Component.noop)
    })
  ))

test("I'm done keeps a blank paper waiting and saves a painted one", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      s.send(SplatterMessage.ClickedDone())
      assert.equal(s.model.finishedOpen, false)
      s.send(SplatterMessage.ChangedToy({ undoable: 1, strokes: 1, ready: true }))
      s.send(SplatterMessage.ClickedDone()).resolve(FinishToyArt, {
        image: "data:image/png;base64,AAAA",
        droppedOldest: false
      })
      assert.equal(s.model.finishedOpen, true)
      assert.equal(s.model.finished, "data:image/png;base64,AAAA")
      s.resolve(Celebrate, Component.noop)
      s.send(SplatterMessage.ClickedSaveArt()).resolve(SaveToyArt, undefined)
      assert.notEqual(s.model.notice, null)
      s.send(SplatterMessage.ClickedPrintArt()).resolve(PrintImage, Component.noop)
      s.send(SplatterMessage.ClickedNewPaper()).resolve(ClearToy, Component.noop)
      assert.equal(s.model.finishedOpen, false)
      assert.equal(s.model.finished, null)
      assert.equal(s.model.seed, nextSeed(5))
    })
  ))

test("a full gallery says the oldest picture made room, and keep painting goes back to the paper", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(9)
      s.send(SplatterMessage.ChangedToy({ undoable: 3, strokes: 3, ready: true }))
      s.send(SplatterMessage.ClickedDone()).resolve(FinishToyArt, {
        image: "data:image/png;base64,BBBB",
        droppedOldest: true
      })
      assert.notEqual(s.model.notice, null)
      s.resolve(Celebrate, Component.noop)
      s.send(SplatterMessage.ClickedKeepPainting())
      assert.equal(s.model.finishedOpen, false)
      assert.equal(s.model.notice, null)
    })
  ))

test("start over asks first and then clears the paper", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* open(5)
      s.send(SplatterMessage.ChangedToy({ undoable: 4, strokes: 4, ready: true }))
      s.send(SplatterMessage.ClickedStartOver())
      assert.equal(s.model.startOverOpen, true)
      s.send(SplatterMessage.RequestedCloseStartOver())
      assert.equal(s.model.startOverOpen, false)
      s.send(SplatterMessage.ClickedStartOver()).send(SplatterMessage.ClickedConfirmStartOver())
      assert.equal(s.model.startOverOpen, false)
      s.resolve(ClearToy, Component.noop)
    })
  ))
