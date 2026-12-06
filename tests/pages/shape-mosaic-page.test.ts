import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { findDesign } from "../../src/constants/shape-mosaic.ts"
import { levelMark } from "../../src/domain/progress.ts"
import { boxOf, designWindow, mosaicStage, poseVertices, slotsOf } from "../../src/engine/shape-mosaic.ts"
import { ShapeMosaicPageNoDeps } from "../../src/features/shape-mosaic/shape-mosaic-page.ts"
import { ShapeMosaicEvents, ShapeMosaicMessage } from "../../src/features/shape-mosaic/shape-mosaic-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.shapeMosaic

const startMosaic = (seed: number) =>
  Story.make(ShapeMosaicPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []).loaded("voice", false))
  )

type Mosaic = Effect.Success<ReturnType<typeof startMosaic>>

const slotsIn = (s: Mosaic) => slotsOf(findDesign(s.model.design)?.pieces ?? [])

const liftOf = (s: Mosaic): number => {
  return (
    mosaicStage(designWindow(slotsIn(s), config.windowPad), s.model.cells, true, config.trayFill).cell * config.dragLift
  )
}

const dropAt = (s: Mosaic, id: number, x: number, y: number): Mosaic =>
  s
    .send(ShapeMosaicMessage.PressedPiece({ id, x: 0, y: 0, wide: true }))
    .send(ShapeMosaicMessage.DraggedPiece({ x, y }))
    .send(ShapeMosaicMessage.ReleasedPiece({ x, y, moved: true }))

const placeAll = (s: Mosaic): Mosaic => {
  const slots = slotsIn(s)
  const lift = liftOf(s)
  const taken = new Set<number>()
  for (const piece of s.model.pieces) {
    const index = slots.findIndex(
      (slot, at) => !taken.has(at) && slot.shape === piece.shape && slot.turn === piece.turn && slot.flip === piece.flip
    )
    const slot = slots[index]
    if (slot !== undefined) {
      dropAt(s, piece.id, slot.x, slot.y + lift)
      taken.add(index)
    }
  }
  return s
}

const finishPuzzle = (s: Mosaic): Mosaic =>
  placeAll(s).resolve(MarkGameProgress, Component.noop).resolve(Celebrate, Component.noop)

test("the ready screen keeps the rolled seed and Play deals its puzzle at the first level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMosaic(7)
      assert.equal(s.model.phase, "ready")
      assert.equal(s.model.seed, 7)
      s.send(ShapeMosaicMessage.ClickedPlay())
      assert.deepEqual(s.pending[0]?.command.args, { game: "shape-mosaic", mark: levelMark(1) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.phase, "playing")
      assert.equal(s.model.seed, 7)
      assert.equal(s.model.level, 1)
      assert.equal(s.model.pieces.length, slotsIn(s).length)
      assert.ok(s.model.pieces.every((piece) => piece.spot === "tray"))
    })
  ))

test("two clean puzzles climb a level, and Next deals a new design each time", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMosaic(7)
      s.send(ShapeMosaicMessage.ClickedPlay()).resolve(MarkGameProgress, Component.noop)
      const first = s.model.design
      finishPuzzle(s)
      assert.equal(s.model.phase, "done")
      assert.equal(s.model.move, "stay")
      s.send(ShapeMosaicMessage.ClickedNext())
      assert.equal(s.model.phase, "playing")
      assert.notEqual(s.model.seed, 7)
      assert.notEqual(s.model.design, first)
      finishPuzzle(s)
      assert.equal(s.model.move, "up")
      assert.equal(s.model.level, 2)
      s.send(ShapeMosaicMessage.ClickedBack()).emitted(ShapeMosaicEvents.RequestedBack())
    })
  ))

test("a piece dropped off the board goes back to the tray without counting a miss", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMosaic(11)
      s.send(ShapeMosaicMessage.ClickedPlay()).resolve(MarkGameProgress, Component.noop)
      const box = boxOf(slotsIn(s).flatMap(poseVertices))
      const piece = s.model.pieces[0]
      assert.ok(piece !== undefined)
      dropAt(s, piece.id, box.x - box.w, box.y - box.h)
      assert.equal(s.model.misses, 0)
      assert.equal(s.model.pieces[0]?.spot, "tray")
      assert.equal(s.model.selected, piece.id)
      s.send(ShapeMosaicMessage.ClickedHint())
      assert.equal(s.model.hints, 1)
      assert.ok(s.model.hintSlot !== null)
    })
  ))

test("picking an age on the ready screen sets the band's level without dealing", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMosaic(7)
      s.send(ShapeMosaicMessage.PickedAge({ band: "7-8" }))
      assert.equal(s.model.phase, "ready")
      assert.equal(s.model.band, "7-8")
      assert.equal(s.model.level, 5)
      assert.equal(s.model.seed, 7)
      s.send(ShapeMosaicMessage.ClickedPlay())
      assert.deepEqual(s.pending[0]?.command.args, { game: "shape-mosaic", mark: levelMark(5) })
      s.resolve(MarkGameProgress, Component.noop)
      assert.equal(s.model.level, 5)
    })
  ))

test("picking an age mid-puzzle deals a new puzzle at that level", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMosaic(7)
      s.send(ShapeMosaicMessage.ClickedPlay()).resolve(MarkGameProgress, Component.noop)
      s.send(ShapeMosaicMessage.PickedAge({ band: "5-6" }))
      assert.equal(s.model.phase, "playing")
      assert.equal(s.model.level, 3)
      assert.notEqual(s.model.seed, 7)
    })
  ))
