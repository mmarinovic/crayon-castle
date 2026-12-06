import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { SunsetColorIds } from "../../src/constants/sunset-sky.ts"
import { makeSunset } from "../../src/engine/sunset-sky.ts"
import { BandDropIds, PaintDragIds, SunsetSkyMessage } from "../../src/features/sunset-sky/sunset-sky-message.ts"
import { FinishSunset, SunsetSkyPageNoDeps, WaitForReveal } from "../../src/features/sunset-sky/sunset-sky-page.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const text = textFor(quietPreferences.language).strings

const nameOf = (args: unknown): string => Schema.decodeUnknownSync(Schema.Struct({ name: Schema.String }))(args).name

const startSky = (seed: number) =>
  Story.make(SunsetSkyPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

test("tapping a stripe needs a paint first, then a picked paint fills it", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSky(2)
      s.send(SunsetSkyMessage.TappedBand({ band: 0 }))
      assert.equal(s.model.needPaint, true)
      assert.deepEqual(s.model.fills, [])
      s.send(SunsetSkyMessage.PickedPaint({ color: "violet" })).send(SunsetSkyMessage.TappedBand({ band: 0 }))
      assert.equal(s.model.needPaint, false)
      assert.equal(s.model.fills[0], "violet")
      assert.equal(s.model.finished, false)
    })
  ))

test("dragging paints onto every stripe reveals the sunset, saves it and opens the finish card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startSky(2)
      const sunset = makeSunset(1, s.model.seed)
      s.send(SunsetSkyMessage.DroppedPaint({ item: PaintDragIds.id(0), target: null }))
      assert.deepEqual(s.model.fills, [])
      for (let band = 0; band < sunset.bands; band++) {
        s.send(SunsetSkyMessage.DroppedPaint({ item: PaintDragIds.id(band + 2), target: BandDropIds.id(band) }))
      }
      assert.deepEqual(s.model.fills, SunsetColorIds.slice(2, 2 + sunset.bands))
      assert.equal(s.model.finished, true)
      assert.equal(s.model.picked, SunsetColorIds[1 + sunset.bands])
      assert.equal(nameOf(s.pending[0]?.command.args), text.apps["sunset-sky"].name)
      s.resolve(FinishSunset, SunsetSkyMessage.SucceededFinishSunset({ droppedOldest: false }))
      s.resolve(WaitForReveal, SunsetSkyMessage.CompletedWaitForReveal({ seed: s.model.seed }))
      s.resolve(Celebrate, Component.noop)
      assert.equal(s.model.cardOpen, true)
      assert.equal(s.model.notice, text.games["sunset-sky"].saved)
      s.send(SunsetSkyMessage.DroppedPaint({ item: PaintDragIds.id(0), target: BandDropIds.id(0) }))
      assert.equal(s.model.fills[0], SunsetColorIds[2])
      const seed = s.model.seed
      s.send(SunsetSkyMessage.ClickedNewSky())
      assert.notEqual(s.model.seed, seed)
      assert.equal(s.model.finished, false)
      assert.deepEqual(s.model.fills, [])
    })
  ))
