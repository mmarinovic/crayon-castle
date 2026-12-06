import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { itemMark } from "../../src/domain/progress.ts"
import { LightAndDarkMessage } from "../../src/features/light-and-dark/light-and-dark-message.ts"
import { LightAndDarkPageNoDeps } from "../../src/features/light-and-dark/light-and-dark-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.lightAndDark

const start = () =>
  Story.make(LightAndDarkPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(7)).loaded("progress", []))
  )

test("pouring enough different jars fills the shelf and celebrates", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start()
      s.send(LightAndDarkMessage.PickedMode({ mode: "make" }))
      for (let jar = 0; jar < config.ladderGoal; jar++) {
        for (let drop = 0; drop < jar; drop++) {
          s.send(LightAndDarkMessage.AddedDrop({ paint: "white" }))
        }
        s.send(LightAndDarkMessage.ClickedPour())
      }
      assert.equal(s.model.shelf.length, config.ladderGoal)
      assert.deepEqual(s.model.won, ["make"])
      assert.deepEqual(s.pending[1]?.command.args, { game: "light-and-dark", mark: itemMark("make") })
      s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
      s.send(LightAndDarkMessage.ClickedAgain())
      assert.deepEqual(s.model.shelf, [])
    })
  ))

test("matching a jar follows the hint until it is solved", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start()
      s.send(LightAndDarkMessage.PickedMode({ mode: "match" }))
      s.send(LightAndDarkMessage.AddedDrop({ paint: "black" }))
      s.send(LightAndDarkMessage.ClickedHint())
      assert.deepEqual({ step: s.model.step }, { step: "empty" })
      s.send(LightAndDarkMessage.ClickedEmpty())
      for (let turn = 0; turn < config.maxDrops && s.model.won.length === 0; turn++) {
        s.send(LightAndDarkMessage.ClickedHint())
        const step = s.model.step
        assert.ok(step === "white" || step === "black")
        s.send(LightAndDarkMessage.AddedDrop({ paint: step }))
      }
      assert.deepEqual(s.model.won, ["match-0"])
      s.resolve(Celebrate, Component.noop).resolve(MarkGameProgress, Component.noop)
    })
  ))
