import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { AppConfig } from "../../src/config.ts"
import { kiteSvg } from "../../src/engine/kite-maker.ts"
import { KiteMakerPageNoDeps, SaveKite, WaitForGust } from "../../src/features/kite-maker/kite-maker-page.ts"
import { KiteMakerEvents, KiteMakerMessage } from "../../src/features/kite-maker/kite-maker-message.ts"
import { textFor } from "../../src/i18n/text.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const config = AppConfig.kiteMaker
const text = textFor(quietPreferences.language).strings

test("a kite is picked, painted, given a tail and flown until it lands on the finish card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* Story.make(KiteMakerPageNoDeps, { preferences: quietPreferences })
      assert.equal(s.model.phase, "shape")
      s.send(KiteMakerMessage.PickedShape({ shape: "hexagon" }))
      assert.equal(s.model.phase, "decorate")
      assert.equal(s.model.panels.length, 6)
      s.send(KiteMakerMessage.ClickedTail())
      assert.equal(s.model.phase, "decorate")
      s.send(KiteMakerMessage.PickedColor({ color: "blue" }))
      s.send(KiteMakerMessage.PickedPattern({ pattern: "dots" }))
      for (let index = 0; index < 6; index++) {
        s.send(KiteMakerMessage.TappedPanel({ index }))
      }
      assert.deepEqual(s.model.panels[5], { color: "blue", pattern: "dots" })
      s.send(KiteMakerMessage.ClickedTail())
      assert.equal(s.model.phase, "tail")
      s.send(KiteMakerMessage.ClickedFly())
      assert.equal(s.model.phase, "tail")
      s.send(KiteMakerMessage.PickedBow({ bow: "sun" }))
      s.send(KiteMakerMessage.PickedBow({ bow: "mint" }))
      s.send(KiteMakerMessage.ClickedRemoveBow())
      assert.deepEqual(s.model.bows, ["sun"])
      s.send(KiteMakerMessage.ClickedRepaint())
      assert.equal(s.model.phase, "decorate")
      s.send(KiteMakerMessage.PickedColor({ color: "pink" }))
      s.send(KiteMakerMessage.PickedPattern({ pattern: "stripes" }))
      s.send(KiteMakerMessage.TappedPanel({ index: 2 }))
      assert.deepEqual(s.model.panels[2], { color: "pink", pattern: "stripes" })
      s.send(KiteMakerMessage.ClickedTail())
      assert.equal(s.model.phase, "tail")
      assert.deepEqual(s.model.bows, ["sun"])
      s.send(KiteMakerMessage.ClickedFly())
      assert.equal(s.model.phase, "flying")
      for (let gust = 1; gust <= config.gusts; gust++) {
        s.resolve(WaitForGust, KiteMakerMessage.CompletedWaitForGust({ gust }))
        assert.equal(s.model.gust, gust)
      }
      assert.equal(s.model.finished, true)
      const save = s.pending.find((pending) => pending.command.name === SaveKite.key)
      assert.deepEqual(save?.command.args, {
        svg: kiteSvg({ ...s.model, tail: true }, config.imageSize),
        name: text.apps["kite-maker"].name
      })
      assert.match(kiteSvg({ ...s.model, tail: true }, config.imageSize), /#F06292/)
      s.resolve(SaveKite, KiteMakerMessage.SucceededSaveKite({ droppedOldest: false }))
      assert.equal(s.model.notice, text.games["kite-maker"].saved)
      s.resolve(Celebrate, Component.noop)
      s.send(KiteMakerMessage.ClickedAgain())
      assert.equal(s.model.phase, "shape")
      assert.deepEqual(s.model.bows, [])
      s.send(KiteMakerMessage.ClickedBack()).emitted(KiteMakerEvents.RequestedBack())
    })
  ))

test("a full gallery and a failed save each leave their own note on the finish card", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* Story.make(KiteMakerPageNoDeps, { preferences: quietPreferences })
      s.send(KiteMakerMessage.PickedShape({ shape: "delta" }))
      for (let index = 0; index < 3; index++) {
        s.send(KiteMakerMessage.TappedPanel({ index }))
      }
      s.send(KiteMakerMessage.ClickedTail())
      s.send(KiteMakerMessage.PickedBow({ bow: "grape" }))
      s.send(KiteMakerMessage.ClickedFly())
      for (let gust = 1; gust <= config.gusts; gust++) {
        s.resolve(WaitForGust, KiteMakerMessage.CompletedWaitForGust({ gust }))
      }
      s.resolve(SaveKite, KiteMakerMessage.SucceededSaveKite({ droppedOldest: true }))
      assert.equal(s.model.notice, text.ui.galleryFull)
      s.resolve(Celebrate, Component.noop)
      s.send(KiteMakerMessage.ClickedAgain())
      assert.equal(s.model.notice, null)
      s.send(KiteMakerMessage.PickedShape({ shape: "diamond" }))
      for (let index = 0; index < 4; index++) {
        s.send(KiteMakerMessage.TappedPanel({ index }))
      }
      s.send(KiteMakerMessage.ClickedTail())
      s.send(KiteMakerMessage.PickedBow({ bow: "sky" }))
      s.send(KiteMakerMessage.ClickedFly())
      for (let gust = 1; gust <= config.gusts; gust++) {
        s.resolve(WaitForGust, KiteMakerMessage.CompletedWaitForGust({ gust }))
      }
      s.resolve(SaveKite, KiteMakerMessage.FailedSaveKite())
      assert.equal(s.model.notice, text.ui.saveUnavailable)
      s.resolve(Celebrate, Component.noop)
    })
  ))
