import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Duration, Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { AppConfig } from "../../src/config.ts"
import { PlayCue } from "../../src/commands/play-cue.ts"
import { SpeakWords } from "../../src/commands/speak-words.ts"
import { textFor } from "../../src/i18n/text.ts"
import { puppetSvg } from "../../src/engine/puppet-maker.ts"
import {
  PuppetMakerPageNoDeps,
  SavePuppet,
  WaitForTalk,
  greetingText
} from "../../src/features/puppet-maker/puppet-maker-page.ts"
import { PuppetMakerEvents, PuppetMakerMessage } from "../../src/features/puppet-maker/puppet-maker-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

test("a puppet is built part by part, puts on a show and takes a bow", () =>
  runStory(
    Effect.gen(function* () {
      const s = (yield* Story.make(PuppetMakerPageNoDeps, { preferences: quietPreferences })).pipe(rolled(4))
      assert.equal(s.model.step, "body")
      s.send(PuppetMakerMessage.PickedKind({ kind: "stick" }))
      s.send(PuppetMakerMessage.PickedColor({ color: "green" }))
      s.send(PuppetMakerMessage.ClickedShow())
      assert.equal(s.model.phase, "build")
      s.send(PuppetMakerMessage.ClickedNext())
      assert.equal(s.model.step, "eyes")
      s.send(PuppetMakerMessage.PickedEyes({ eyes: "googly" }))
      assert.equal(s.model.step, "mouth")
      s.send(PuppetMakerMessage.PickedMouth({ mouth: "teeth" }))
      assert.equal(s.model.step, "hair")
      s.send(PuppetMakerMessage.PickedHair({ hair: "curly" }))
      s.send(PuppetMakerMessage.PickedHat({ hat: "crown" }))
      assert.deepEqual(s.model.puppet, {
        kind: "stick",
        color: "green",
        eyes: "googly",
        mouth: "teeth",
        hair: "curly",
        hat: "crown"
      })
      s.send(PuppetMakerMessage.ClickedShow())
      assert.equal(s.model.phase, "show")
      s.send(PuppetMakerMessage.TappedPuppet())
      assert.equal(s.model.talking, true)
      s.resolve(WaitForTalk, PuppetMakerMessage.CompletedWaitForTalk({ talks: 1 }))
      assert.equal(s.model.talking, false)
      s.send(PuppetMakerMessage.ClickedBow())
      assert.equal(s.model.finished, true)
      const save = s.pending.find((pending) => pending.command.name === SavePuppet.key)
      assert.deepEqual(save?.command.args, {
        svg: puppetSvg(s.model.puppet, AppConfig.puppetMaker.imageSize),
        name: textFor(quietPreferences.language).strings.apps["puppet-maker"].name
      })
      s.resolve(SavePuppet, PuppetMakerMessage.SucceededSavePuppet({ droppedOldest: false }))
      assert.equal(s.model.notice, textFor(quietPreferences.language).strings.games["puppet-maker"].saved)
      s.resolve(Celebrate, Component.noop)
      s.send(PuppetMakerMessage.TappedPuppet())
      assert.equal(s.model.talks, 1)
      s.send(PuppetMakerMessage.ClickedAgain())
      assert.equal(s.model.phase, "build")
      assert.equal(s.model.puppet.eyes, null)
      s.send(PuppetMakerMessage.ClickedBack()).emitted(PuppetMakerEvents.RequestedBack())
    })
  ))

test("tapping the puppet says a greeting in the child's language", () =>
  runStory(
    Effect.gen(function* () {
      const preferences = { ...quietPreferences, sound: true, voice: true, language: "hr" as const }
      const s = (yield* Story.make(PuppetMakerPageNoDeps, { preferences })).pipe(rolled(9))
      s.send(PuppetMakerMessage.ClickedSurprise()).resolve(PlayCue, Component.noop)
      s.send(PuppetMakerMessage.ClickedShow()).resolve(PlayCue, Component.noop)
      s.send(PuppetMakerMessage.TappedPuppet())
      const spoken = s.pending.find((pending) => pending.command.name === SpeakWords.key)
      assert.deepEqual(spoken?.command.args, {
        words: greetingText(textFor("hr"), s.model.seed, 0),
        language: "hr",
        delay: Duration.millis(AppConfig.puppetMaker.speakDelayMs)
      })
      s.resolve(SpeakWords, Component.noop)
      s.resolve(WaitForTalk, PuppetMakerMessage.CompletedWaitForTalk({ talks: 1 }))
      s.send(PuppetMakerMessage.TappedPuppet())
      assert.equal(s.model.talks, 2)
      s.resolve(SpeakWords, Component.noop)
      s.resolve(WaitForTalk, PuppetMakerMessage.CompletedWaitForTalk({ talks: 2 }))
      assert.equal(s.model.talking, false)
    })
  ))

test("the puppet stays quiet when the voice setting is off", () =>
  runStory(
    Effect.gen(function* () {
      const preferences = { ...quietPreferences, sound: true, voice: false }
      const s = (yield* Story.make(PuppetMakerPageNoDeps, { preferences })).pipe(rolled(9))
      s.send(PuppetMakerMessage.ClickedSurprise()).resolve(PlayCue, Component.noop)
      s.send(PuppetMakerMessage.ClickedShow()).resolve(PlayCue, Component.noop)
      s.send(PuppetMakerMessage.TappedPuppet())
      assert.equal(
        s.pending.some((pending) => pending.command.name === SpeakWords.key),
        false
      )
      s.resolve(WaitForTalk, PuppetMakerMessage.CompletedWaitForTalk({ talks: 1 }))
      assert.equal(s.model.talking, false)
    })
  ))

test("a puppet that can't be saved says so on the finish card", () =>
  runStory(
    Effect.gen(function* () {
      const s = (yield* Story.make(PuppetMakerPageNoDeps, { preferences: quietPreferences })).pipe(rolled(9))
      s.send(PuppetMakerMessage.ClickedSurprise())
      s.send(PuppetMakerMessage.ClickedShow())
      s.send(PuppetMakerMessage.ClickedBow())
      s.resolve(SavePuppet, PuppetMakerMessage.FailedSavePuppet())
      assert.equal(s.model.notice, textFor(quietPreferences.language).strings.ui.saveUnavailable)
      s.resolve(Celebrate, Component.noop)
      s.send(PuppetMakerMessage.ClickedChange())
      assert.equal(s.model.notice, null)
    })
  ))
