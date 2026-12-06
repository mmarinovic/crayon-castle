import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { AppConfig } from "../../src/config.ts"
import { KiteMakerPageNoDeps, WaitForGust } from "../../src/features/kite-maker/kite-maker-page.ts"
import { KiteMakerEvents, KiteMakerMessage } from "../../src/features/kite-maker/kite-maker-message.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const config = AppConfig.kiteMaker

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
      s.send(KiteMakerMessage.ClickedFly())
      assert.equal(s.model.phase, "flying")
      for (let gust = 1; gust <= config.gusts; gust++) {
        s.resolve(WaitForGust, KiteMakerMessage.CompletedWaitForGust({ gust }))
        assert.equal(s.model.gust, gust)
      }
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(KiteMakerMessage.ClickedAgain())
      assert.equal(s.model.phase, "shape")
      assert.deepEqual(s.model.bows, [])
      s.send(KiteMakerMessage.ClickedBack()).emitted(KiteMakerEvents.RequestedBack())
    })
  ))
