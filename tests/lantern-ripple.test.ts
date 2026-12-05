import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  answer,
  answerOrder,
  colorOf,
  dealTrial,
  expectedNext,
  holdMs,
  lanternLights,
  roundStars,
  trialSeed,
  trialsDone,
  turnedSpot
} from "../src/engine/lantern-ripple.ts"
import type { LanternLevel, LanternState, LanternTrial } from "../src/engine/lantern-ripple.ts"
import { seededRandom } from "../src/engine/random.ts"

const config = AppConfig.lanternRipple
const levels: ReadonlyArray<LanternLevel> = config.levels

const trial: LanternTrial = {
  lanterns: [
    { spot: 4, color: 0 },
    { spot: 1, color: 3 },
    { spot: 8, color: 5 }
  ],
  tray: [5, 0, 3, 2],
  quarter: 0
}

test("every level deals distinct lanterns with their colors in the tray", () => {
  for (const level of levels) {
    for (let seed = 1; seed < 30; seed++) {
      const dealt = dealTrial(level, seededRandom(seed), config.colorCount)
      const spots = dealt.lanterns.map((lantern) => lantern.spot)
      assert.equal(new Set(spots).size, level.span)
      assert.ok(spots.every((spot) => spot >= 0 && spot < level.rows * level.cols))
      assert.equal(new Set(dealt.lanterns.map((lantern) => lantern.color)).size, level.span)
      if (level.tray > 0) {
        assert.ok(dealt.lanterns.every((lantern) => dealt.tray.includes(lantern.color)))
        assert.equal(dealt.tray.length, Math.max(level.tray, level.span))
      }
      assert.equal(dealt.quarter === 0, level.mode !== "shift")
    }
  }
})

test("the levels grow from short sequences to binding, backward and turning", () => {
  const modes = levels.map((level) => level.mode)
  assert.equal(modes[0], "forward")
  assert.ok(modes.indexOf("binding") < modes.indexOf("backward"))
  assert.ok(modes.indexOf("backward") < modes.indexOf("shift"))
  assert.equal(levels[0]?.span, 2)
})

test("forward lanterns are lit in the order they glowed", () => {
  assert.deepEqual(answer(trial, "forward", [], 4, null), { _tag: "Lit", spot: 4, color: 0, finished: false })
  assert.deepEqual(answer(trial, "forward", [], 1, null), { _tag: "Missed", spot: 1 })
  assert.deepEqual(answer(trial, "forward", [4, 1], 8, null), { _tag: "Lit", spot: 8, color: 5, finished: true })
  assert.deepEqual(answer(trial, "forward", [4], 4, null), { _tag: "Ignored" })
})

test("backward lanterns are lit from the last one to the first", () => {
  assert.deepEqual(
    answerOrder(trial, "backward").map((lantern) => lantern.spot),
    [8, 1, 4]
  )
  assert.equal(answer(trial, "backward", [], 4, null)._tag, "Missed")
  assert.equal(answer(trial, "backward", [], 8, null)._tag, "Lit")
  assert.equal(expectedNext(trial, "backward", [8])?.spot, 1)
})

test("binding needs the right color on the right lantern, in any order", () => {
  assert.equal(answer(trial, "binding", [], 8, 5)._tag, "Lit")
  assert.equal(answer(trial, "binding", [], 8, 0)._tag, "Missed")
  assert.equal(answer(trial, "binding", [], 0, 0)._tag, "Missed")
  assert.equal(answer(trial, "binding", [], 1, null)._tag, "Ignored")
  assert.deepEqual(answer(trial, "shift", [8, 4], 1, 3), { _tag: "Lit", spot: 1, color: 3, finished: true })
  assert.equal(colorOf(trial, 1), 3)
  assert.equal(colorOf(trial, 0), null)
})

test("a quarter turn moves every spot of the rack clockwise", () => {
  assert.equal(turnedSpot(0, 3, 1), 2)
  assert.equal(turnedSpot(2, 3, 1), 8)
  assert.equal(turnedSpot(4, 3, 1), 4)
  assert.equal(turnedSpot(0, 3, -1), 6)
  for (let spot = 0; spot < 9; spot++) {
    assert.equal(turnedSpot(turnedSpot(spot, 3, 1), 3, -1), spot)
    assert.equal(turnedSpot(spot, 3, 4), spot)
  }
})

test("the level ladder climbs exactly as many levels as there are", () => {
  assert.equal(AppConfig.lanternRipple.ladder.maxLevel, AppConfig.lanternRipple.levels.length)
})

const watching: LanternState = {
  phase: "watch",
  glowing: true,
  step: 1,
  lit: [],
  stepMisses: 0,
  miss: null,
  misses: 0
}

const grid: LanternLevel = { mode: "forward", rows: 3, cols: 3, span: 3, tray: 0 }

test("only the lantern on the current step glows while watching a sequence", () => {
  const lights = lanternLights(trial, grid, watching, config.hintAfter)
  assert.equal(lights.length, 9)
  assert.deepEqual(
    lights.filter((light) => light.color !== null).map((light) => [light.spot, light.color, light.bright]),
    [[1, 3, true]]
  )
  const chord = lanternLights(trial, { ...grid, mode: "binding" }, watching, config.hintAfter)
  assert.deepEqual(
    chord.filter((light) => light.bright).map((light) => light.spot),
    [1, 4, 8]
  )
})

test("lit lanterns keep their color, misses wobble and repeated misses show a hint", () => {
  const answering: LanternState = { ...watching, phase: "answer", glowing: false, lit: [4], miss: 2, misses: 3 }
  const lights = lanternLights(trial, grid, answering, config.hintAfter)
  assert.equal(lights[4]?.color, 0)
  assert.equal(lights[4]?.bright, false)
  assert.equal(lights[2]?.wobble, "miss-3")
  assert.ok(lights.every((light) => light.hint === null))
  const stuck = lanternLights(trial, grid, { ...answering, stepMisses: config.hintAfter }, config.hintAfter)
  assert.deepEqual(
    stuck.filter((light) => light.hint !== null).map((light) => [light.spot, light.hint]),
    [[1, 3]]
  )
  const done = lanternLights(trial, grid, { ...answering, phase: "done" }, config.hintAfter)
  assert.deepEqual(
    done.filter((light) => light.color !== null && light.bright).map((light) => light.spot),
    [1, 4, 8]
  )
})

test("trial seeds, hold time, finished trials and stars", () => {
  assert.equal(trialSeed(10, 2, config.trialSeedStep), 10 + 2 * config.trialSeedStep)
  assert.equal(holdMs(grid, config), config.holdBaseMs + config.holdPerLanternMs * 3)
  assert.equal(trialsDone("answer", 1, 4), 1)
  assert.equal(trialsDone("lit", 1, 4), 2)
  assert.equal(trialsDone("done", 1, 4), 4)
  assert.equal(roundStars(0, config.starMistakes), 3)
  assert.equal(roundStars(config.starMistakes[1], config.starMistakes), 2)
  assert.equal(roundStars(config.starMistakes[1] + 1, config.starMistakes), 1)
})
