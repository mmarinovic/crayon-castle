import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { isRobotDone, makeRobotPlan, partChoices, partFits, slotAt } from "../../src/engine/robot-workshop.ts"
import { RobotWorkshopPageNoDeps, WaitBeforeNextRound } from "../../src/features/robot-workshop/robot-workshop-page.ts"
import { RobotWorkshopEvents, RobotWorkshopMessage } from "../../src/features/robot-workshop/robot-workshop-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.robotWorkshop

const startWorkshop = (seed: number) =>
  Story.make(RobotWorkshopPageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Workshop = Effect.Success<ReturnType<typeof startWorkshop>>

const planOf = (s: Workshop) => makeRobotPlan(s.model.dealt ?? s.model.level ?? 1, s.model.seed)

const build = (s: Workshop): Workshop => {
  const plan = planOf(s)
  for (let placed = 0; !isRobotDone(plan, placed); placed++) {
    const slot = slotAt(plan, placed)
    assert.ok(slot !== null)
    const choice = partChoices(plan, slot, s.model.seed).findIndex((part) => partFits(plan, slot, part))
    s.send(RobotWorkshopMessage.PickedPart({ choice }))
  }
  return s
}

test("a clean session builds every robot, keeps the built robot when the level climbs, and finishes", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startWorkshop(7)
      let climbed = false
      for (let round = 1; round <= config.roundsPerSession; round++) {
        const plan = planOf(s)
        const level = s.model.level ?? 1
        build(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        assert.deepEqual(planOf(s), plan)
        if (s.model.bumped) {
          climbed = true
          assert.equal(s.model.dealt, level)
          assert.ok((s.model.level ?? 0) > level)
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, RobotWorkshopMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(s.model.placed, 0)
          assert.equal(s.model.dealt, null)
        }
      }
      assert.ok(climbed)
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(RobotWorkshopMessage.ClickedAgain())
      assert.equal(s.model.finished, false)
      s.send(RobotWorkshopMessage.ClickedBack()).emitted(RobotWorkshopEvents.RequestedBack())
    })
  ))
