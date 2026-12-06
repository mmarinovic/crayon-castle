import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { AppConfig } from "../../src/config.ts"
import { MixChallenges } from "../../src/constants/mixing.ts"
import { Pigments } from "../../src/constants/palette.ts"
import { MixingLabMessage } from "../../src/features/mixing-lab/mixing-lab-message.ts"
import { MixingLabPage } from "../../src/features/mixing-lab/mixing-lab-page.ts"
import { quietPreferences, runStory } from "../helpers.ts"

const start = (language: "en" | "hr") =>
  Story.make(MixingLabPage, { preferences: { ...quietPreferences, voice: true, language } })

type Lab = Effect.Success<ReturnType<typeof start>>

const mix = (s: Lab, level: number) => {
  const recipe = MixChallenges[level]?.recipe ?? {}
  Pigments.forEach((pigment) => {
    for (let drop = 0; drop < (recipe[pigment.id] ?? 0); drop++) {
      s.send(MixingLabMessage.AddedDrop({ pigment: pigment.id }))
    }
  })
}

const said = (s: Lab): string | undefined => {
  const words = s.pending
    .map((entry) => entry.command.args)
    .find((args): args is { words: string } => typeof args === "object" && args !== null && "words" in args)
  s.resolve(Celebrate, Component.noop)
  if (words !== undefined) {
    s.resolve(SpeakWords, Component.noop)
  }
  return words?.words
}

test("mixing a challenge's recipe solves it and names the new color out loud", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start("hr")
      mix(s, 0)
      assert.equal(s.model.solved, true)
      assert.equal(said(s), "Uspjelo je! Ovo je narančasta.")
      s.send(MixingLabMessage.AddedDrop({ pigment: "blue" }))
      assert.equal(s.model.drops.blue, 0)
      s.send(MixingLabMessage.ClickedNext())
      assert.deepEqual([s.model.level, s.model.solved], [1, false])
    })
  ))

test("the last challenge finishes the lab, and Play again starts from the first color", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* start("en")
      MixChallenges.forEach((challenge, level) => {
        mix(s, level)
        assert.equal(s.model.solved, true, challenge.id)
        assert.equal(s.model.finished, level === MixChallenges.length - 1)
        said(s)
        if (!s.model.finished) {
          s.send(MixingLabMessage.ClickedNext())
        }
      })
      s.send(MixingLabMessage.ClickedAgain())
      assert.deepEqual([s.model.level, s.model.finished, s.model.solved], [0, false, false])
      s.send(MixingLabMessage.PickedMode({ mode: "free" }))
      s.send(MixingLabMessage.AddedDrop({ pigment: "red" }))
      s.send(MixingLabMessage.ClickedKeep())
      assert.equal(s.model.kept.length, AppConfig.mixingLab.keptColors)
      assert.equal(s.model.kept[0]?.drops.red, 1)
    })
  ))
