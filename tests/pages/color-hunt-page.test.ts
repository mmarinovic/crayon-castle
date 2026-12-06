import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { ColorHuntMessage } from "../../src/features/color-hunt/color-hunt-message.ts"
import { ColorHuntPageNoDeps } from "../../src/features/color-hunt/color-hunt-page.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const start = (voice: boolean) =>
  Story.make(ColorHuntPageNoDeps, { preferences: { ...quietPreferences, voice } }).pipe(
    Effect.map((s) => s.pipe(rolled(4)).loaded("progress", []))
  )

test("with the voice on, each new color to find is said out loud", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(true)
      s.send(ColorHuntMessage.PickedLittleHunter())
      s.send(ColorHuntMessage.PickedLevel({ index: 0 }))
      assert.match(JSON.stringify(s.pending.at(-1)?.command.args), /"words":"Find: /)
      s.resolve(SpeakWords, Component.noop)
      assert.equal(s.model.round, 0)
    })
  ))

test("with the voice off, nothing is said", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start(false)
      s.send(ColorHuntMessage.PickedLevel({ index: 0 }))
      assert.equal(s.pending.length, 0)
    })
  ))
