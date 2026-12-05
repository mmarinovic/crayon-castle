import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { isRobotDone, makeRobotPlan, partChoices, partFits, robotLevel, slotAt } from "../src/engine/robot-workshop.ts"

const levels = AppConfig.robotWorkshop.levels.length

test("every slot offers the planned part once among different choices", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = makeRobotPlan(level, seed)
      assert.equal(plan.slots.length, robotLevel(level).slots)
      for (const slot of plan.slots) {
        const choices = partChoices(plan, slot, seed)
        assert.equal(choices.length, Math.min(robotLevel(level).choices, choices.length))
        assert.ok(choices.length >= 2)
        assert.equal(choices.filter((part) => partFits(plan, slot, part)).length, 1)
        const keys = choices.map((part) => `${part.shape}-${part.color}`)
        assert.equal(new Set(keys).size, keys.length)
      }
    }
  }
})

test("with colors on, a part must match both its shape and its color", () => {
  const plan = makeRobotPlan(6, 4)
  const body = plan.parts.body
  assert.equal(partFits(plan, "body", body), true)
  assert.equal(partFits(plan, "body", { ...body, color: body.color === "red" ? "blue" : "red" }), false)
  assert.equal(slotAt(plan, 0), "body")
  assert.equal(isRobotDone(plan, plan.slots.length), true)
  assert.equal(slotAt(plan, plan.slots.length), null)
  assert.deepEqual(makeRobotPlan(6, 4), plan)
})
