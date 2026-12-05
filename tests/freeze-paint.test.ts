import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  inCircle,
  isFreezeStep,
  isRushing,
  judgeCue,
  levelHasBlue,
  makePatches,
  patchAt,
  planCue,
  tallyCue,
  trialOf
} from "../src/engine/freeze-paint.ts"
import type { FreezeLevel } from "../src/engine/freeze-paint.ts"

const levels: ReadonlyArray<FreezeLevel> = AppConfig.freezePaint.levels

test("cues alternate between painting and freezing, starting with plain painting", () => {
  const level = levels[4]
  assert.ok(level)
  for (let seed = 1; seed < 30; seed++) {
    assert.equal(planCue(level, 0, seed).cue, "paint")
    for (let step = 1; step < 10; step++) {
      const plan = planCue(level, step, seed)
      assert.equal(plan.cue === "freeze", isFreezeStep(step))
      const range = plan.cue === "freeze" ? level.freezeMs : level.paintMs
      assert.ok(plan.ms >= range[0] && plan.ms <= range[1])
      if (plan.cue !== "freeze") {
        assert.ok(level.cues.includes(plan.cue))
      }
    }
  }
  assert.equal(trialOf(5), 2)
})

test("plans repeat for the same seed", () => {
  const level = levels[3]
  assert.ok(level)
  assert.deepEqual(planCue(level, 4, 11), planCue(level, 4, 11))
})

test("early levels only use music and silence, later ones add slow and blue", () => {
  assert.deepEqual(levels[0]?.cues, ["paint"])
  assert.ok(levels.some((level) => level.cues.includes("slow")))
  const first = levels[0]
  const fourth = levels[3]
  assert.ok(first && fourth)
  assert.equal(levelHasBlue(first), false)
  assert.equal(levelHasBlue(fourth), true)
})

test("judging a cue: a still freeze wins, free painting never counts", () => {
  assert.equal(judgeCue("freeze", { painted: 0, slips: 0 }, 0), "win")
  assert.equal(judgeCue("freeze", { painted: 0, slips: 1 }, 0), "miss")
  assert.equal(judgeCue("paint", { painted: 5, slips: 3 }, 0), "skip")
  assert.equal(judgeCue("slow", { painted: 0, slips: 0 }, 0), "skip")
  assert.equal(judgeCue("slow", { painted: 2, slips: 0 }, 0), "win")
  assert.equal(judgeCue("blue", { painted: 2, slips: 2 }, 1), "miss")
})

test("rushing compares speed with the limit", () => {
  assert.equal(isRushing(1, 1000, 0.002), false)
  assert.equal(isRushing(3, 1000, 0.002), true)
  assert.equal(isRushing(3, 0, 0.002), false)
})

test("patches fit on the paper and blue ones can be found", () => {
  for (const aspect of [0.6, 1, 1.4]) {
    const patches = makePatches(7, aspect)
    assert.equal(patches.filter((patch) => patch.tone === "blue").length, 3)
    for (const patch of patches) {
      for (const circle of patch.circles) {
        assert.ok(circle.x - circle.r > -0.05 && circle.x + circle.r < 1.05)
        assert.ok(circle.y - circle.r > -0.05 && circle.y + circle.r < 1 / aspect + 0.05)
      }
    }
    const blue = patches.find((patch) => patch.tone === "blue")?.circles[0]
    assert.ok(blue)
    assert.equal(patchAt(patches, blue.x, blue.y), "blue")
  }
  assert.equal(inCircle({ x: 0, y: 0, r: 1 }, 0.6, 0.6), true)
  assert.equal(inCircle({ x: 0, y: 0, r: 1 }, 0.8, 0.8), false)
  assert.equal(patchAt([], 0.5, 0.5), null)
})

test("the level ladder climbs exactly as many levels as there are", () => {
  assert.equal(AppConfig.freezePaint.ladder.maxLevel, AppConfig.freezePaint.levels.length)
})

test("only a clean freeze counts as frozen, and the game ends after the last freeze", () => {
  const start = { freezes: 0, frozen: 0 }
  assert.deepEqual(tallyCue(start, 0, "win", 2), { freezes: 0, frozen: 0, clean: false, finished: false })
  assert.deepEqual(tallyCue(start, 1, "win", 2), { freezes: 1, frozen: 1, clean: true, finished: false })
  assert.deepEqual(tallyCue(start, 1, "miss", 2), { freezes: 1, frozen: 0, clean: false, finished: false })
  assert.deepEqual(tallyCue({ freezes: 1, frozen: 1 }, 3, "win", 2), {
    freezes: 2,
    frozen: 2,
    clean: true,
    finished: true
  })
})
