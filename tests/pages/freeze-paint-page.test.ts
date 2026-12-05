import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { ClearToy, FinishToyArt } from "../../src/commands/paint-toys.ts"
import { AppConfig } from "../../src/config.ts"
import { isFreezeStep, planCue } from "../../src/engine/freeze-paint.ts"
import { nextSeed } from "../../src/engine/random.ts"
import { levelAt } from "../../src/engine/staircase.ts"
import { FreezePaintPage, WaitForCue } from "../../src/features/freeze-paint/freeze-paint-page.ts"
import { FreezePaintMessage } from "../../src/features/freeze-paint/freeze-paint-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.freezePaint

const startDance = (seed: number) =>
  Story.make(FreezePaintPage, { preferences: quietPreferences }).pipe(
    Effect.map((s) =>
      s
        .pipe(rolled(seed))
        .loaded("progress", [])
        .loaded("voice", false)
        .loaded("hostFeatures", { canSave: true, canPrint: true })
    )
  )

type Dance = Effect.Success<ReturnType<typeof startDance>>

const endCue = (s: Dance): Dance =>
  s.resolve(WaitForCue, FreezePaintMessage.CompletedWaitForCue({ run: s.model.run, step: s.model.step }))

const settleLevelUp = (s: Dance): Dance => (s.model.bumped ? s.resolve(MarkGameProgress, Component.noop) : s)

const startOver = (s: Dance): Dance =>
  endCue(
    s
      .keepPending(WaitForCue)
      .send(FreezePaintMessage.ClickedStartOver())
      .send(FreezePaintMessage.ClickedConfirmStartOver())
      .resolve(ClearToy, Component.noop)
  )

const dance = (s: Dance): Dance => {
  while (s.model.phase === "playing") {
    settleLevelUp(endCue(s))
  }
  return s
}

test("start plays the cues the rolled seed plans and Start over stops them", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startDance(7)
      assert.equal(s.model.phase, "ready")
      s.send(FreezePaintMessage.ClickedStart())
      const seed = nextSeed(7)
      assert.equal(s.model.seed, seed)
      assert.equal(s.model.cue, planCue(levelAt(config.levels, 1), 0, seed).cue)
      assert.deepEqual(s.pending[0]?.command.args, {
        ms: planCue(levelAt(config.levels, 1), 0, seed).ms,
        run: 1,
        step: 0
      })
      endCue(s)
      assert.equal(s.model.step, 1)
      assert.equal(isFreezeStep(s.model.step), true)
      assert.equal(s.model.cue, "freeze")
      startOver(s)
      assert.equal(s.model.phase, "ready")
      assert.equal(s.model.cue, null)
    })
  ))

test("holding still through two freezes climbs a level and five freezes finish the painting", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startDance(7)
      s.send(FreezePaintMessage.ClickedStart())
      endCue(s)
      endCue(s)
      assert.equal(s.model.frozen, 1)
      assert.equal(s.model.feedback, "frozen")
      assert.equal(s.model.level, 1)
      endCue(s)
      endCue(s)
      assert.equal(s.model.level, 2)
      assert.equal(s.model.bumped, true)
      settleLevelUp(s)
      dance(s)
      assert.equal(s.model.phase, "finished")
      assert.equal(s.model.freezes, config.freezes)
      assert.equal(s.model.frozen, config.freezes)
      s.resolve(FinishToyArt, { image: "data:image/png;base64,AAAA", droppedOldest: false })
      assert.equal(s.model.finished, "data:image/png;base64,AAAA")
      s.resolve(Celebrate, Component.noop)
      const played = s.model.seed
      s.send(FreezePaintMessage.ClickedPlayAgain())
      assert.equal(s.model.phase, "playing")
      assert.equal(s.model.frozen, 0)
      assert.notEqual(s.model.seed, played)
      dance(s).resolve(FinishToyArt, { image: "data:image/png;base64,BBBB", droppedOldest: true })
      s.resolve(Celebrate, Component.noop)
      s.send(FreezePaintMessage.ClickedNewPainting()).resolve(ClearToy, Component.noop)
      assert.equal(s.model.phase, "ready")
    })
  ))

test("painting during a freeze is a slip that misses the freeze", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startDance(7)
      s.send(FreezePaintMessage.ClickedStart())
      endCue(s)
      s.keepPending(WaitForCue).send(FreezePaintMessage.SlippedBoard())
      assert.equal(s.model.slips, 1)
      assert.equal(s.model.feedback, "slipped")
      endCue(s)
      assert.equal(s.model.frozen, 0)
      assert.equal(s.model.freezes, 1)
      assert.equal(s.model.slips, 0)
      startOver(s)
    })
  ))

test("picking an age starts that band's level on the next start", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startDance(7)
      s.send(FreezePaintMessage.PickedAge({ band: "7-8" }))
      assert.equal(s.model.band, "7-8")
      assert.equal(s.model.level, 3)
      s.send(FreezePaintMessage.ClickedStart())
      assert.equal(s.model.level, 3)
      assert.equal(s.model.cue, planCue(levelAt(config.levels, 3), 0, s.model.seed).cue)
      startOver(s)
    })
  ))
