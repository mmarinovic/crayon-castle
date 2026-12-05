import { Schema } from "effect"
import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { ageBandLabel, nextAgeBand } from "../src/domain/age-band.ts"
import { CueOutcomes } from "../src/engine/freeze-paint.ts"
import { StairOutcomes } from "../src/engine/sneaky-shades.ts"
import {
  ageStartLevel,
  bandOfLevel,
  newLevelSession,
  sameStartForEveryAge,
  sessionBand,
  sessionLevel,
  startsAt
} from "../src/engine/level-session.ts"
import type { Ladder, LevelRules } from "../src/engine/level-session.ts"
import {
  clampLevel,
  highestLevel,
  judgeEffort,
  judgeRound,
  reachedLevels,
  stepStaircase
} from "../src/engine/staircase.ts"
import type { Staircase, StaircaseRules } from "../src/engine/staircase.ts"
import { levelMark, StoredProgress } from "../src/domain/progress.ts"

const conveyor: LevelRules = {
  minLevel: 1,
  maxLevel: 9,
  upAfter: 2,
  downAfter: 1,
  cleanMistakes: 1,
  struggleMistakes: 3,
  ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
}

const loom: LevelRules = {
  minLevel: 1,
  maxLevel: 9,
  upAfter: 2,
  downAfter: 2,
  cleanMistakes: 1,
  struggleMistakes: 3,
  ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
}

const at = (level: number, rules: Pick<StaircaseRules, "minLevel" | "maxLevel">): Staircase => ({
  level: clampLevel(level, rules),
  wins: 0,
  struggles: 0
})

const climbLoom = (state: Staircase, mistakes: number): Staircase =>
  stepStaircase(state, judgeRound(mistakes, loom), loom).state

const zeroBased: StaircaseRules = { minLevel: 0, maxLevel: 5, upAfter: 2, downAfter: 2 }

const step = (state: Staircase, outcome: "clean" | "okay" | "struggled", rules: StaircaseRules): Staircase =>
  stepStaircase(state, outcome, rules).state

const stored = (ids: ReadonlyArray<string>) => Schema.decodeSync(StoredProgress)(ids)

test("rounds are judged by mistakes", () => {
  assert.equal(judgeRound(0, conveyor), "clean")
  assert.equal(judgeRound(1, conveyor), "clean")
  assert.equal(judgeRound(2, conveyor), "okay")
  assert.equal(judgeRound(5, conveyor), "struggled")
})

test("two clean rounds step up, one struggle steps down", () => {
  const start = at(3, conveyor)
  const once = stepStaircase(start, "clean", conveyor)
  assert.equal(once.move, "stay")
  const twice = stepStaircase(once.state, "clean", conveyor)
  assert.equal(twice.move, "up")
  assert.equal(twice.state.level, 4)
  const down = stepStaircase(twice.state, "struggled", conveyor)
  assert.equal(down.move, "down")
  assert.equal(down.state.level, 3)
})

test("an okay round resets the streak", () => {
  const once = stepStaircase(at(2, conveyor), "clean", conveyor)
  const okay = stepStaircase(once.state, "okay", conveyor)
  const after = stepStaircase(okay.state, "clean", conveyor)
  assert.equal(after.move, "stay")
})

test("the staircase stays inside its levels", () => {
  assert.equal(at(42, conveyor).level, 9)
  const top = stepStaircase(stepStaircase(at(9, conveyor), "clean", conveyor).state, "clean", conveyor)
  assert.equal(top.state.level, 9)
  assert.equal(stepStaircase(at(1, conveyor), "struggled", conveyor).state.level, 1)
})

test("age bands map to levels and back", () => {
  assert.equal(bandOfLevel(1, conveyor), "3-4")
  assert.equal(bandOfLevel(4, conveyor), "5-6")
  assert.equal(bandOfLevel(6, conveyor), "5-6")
  assert.equal(bandOfLevel(9, conveyor), "7-8")
})

test("the reached level is read from saved progress ids", () => {
  assert.deepEqual(levelMark(5), { _tag: "Level", level: 5 })
  assert.equal(sessionLevel(newLevelSession, stored(["level-2", "level-6", "other", "level-4"]), conveyor), 6)
  assert.equal(sessionLevel(newLevelSession, stored(["level-12"]), conveyor), 9)
  assert.equal(sessionLevel(newLevelSession, [], conveyor), 1)
})

test("list ladders climb a list of sizes two wins up and two struggles down", () => {
  const sizes: LevelRules = {
    minLevel: 1,
    maxLevel: 4,
    upAfter: 2,
    downAfter: 2,
    cleanMistakes: 0,
    struggleMistakes: 2,
    ages: sameStartForEveryAge(2)
  }
  assert.equal(sessionLevel(newLevelSession, [], sizes), 2)
  assert.equal(sessionLevel(newLevelSession, stored(["level-9"]), sizes), 4)
  const once = stepStaircase(at(2, sizes), "clean", sizes)
  assert.equal(once.move, "stay")
  const twice = stepStaircase(once.state, judgeRound(0, sizes), sizes)
  assert.deepEqual(twice, { state: { level: 3, wins: 0, struggles: 0 }, move: "up" })
  const slip = stepStaircase(twice.state, judgeRound(2, sizes), sizes)
  const down = stepStaircase(slip.state, judgeRound(5, sizes), sizes)
  assert.equal(down.move, "down")
  assert.equal(down.state.level, 2)
})

test("list ladders keep the start inside the list", () => {
  const sizes: Ladder = { minLevel: 1, maxLevel: 3, upAfter: 2, downAfter: 2, ages: sameStartForEveryAge(9) }
  assert.equal(sessionLevel(newLevelSession, [], sizes), 3)
})

test("loom rules: two clean rounds step up a level", () => {
  const first = climbLoom(at(1, loom), 0)
  assert.equal(first.level, 1)
  const second = climbLoom(first, 1)
  assert.equal(second.level, 2)
  assert.equal(second.wins, 0)
})

test("loom rules: two struggling rounds step down, never below the first level", () => {
  const down = climbLoom(climbLoom(at(5, loom), 4), 3)
  assert.equal(down.level, 4)
  const floor = climbLoom(climbLoom(at(1, loom), 9), 9)
  assert.equal(floor.level, 1)
})

test("loom rules: a middling round resets both streaks", () => {
  assert.deepEqual(climbLoom(climbLoom(at(3, loom), 0), 2), { level: 3, wins: 0, struggles: 0 })
})

test("loom rules: the top level stays the top level", () => {
  assert.equal(climbLoom(climbLoom(at(9, loom), 0), 0).level, 9)
  assert.equal(at(42, loom).level, 9)
})

test("loom rules: age bands map to starting levels and back", () => {
  assert.equal(ageStartLevel("3-4", [], loom), 1)
  assert.equal(ageStartLevel("5-6", [], loom), 4)
  assert.equal(ageStartLevel("7-8", [], loom), 7)
  assert.equal(bandOfLevel(1, loom), "3-4")
  assert.equal(bandOfLevel(3, loom), "3-4")
  assert.equal(bandOfLevel(5, loom), "5-6")
  assert.equal(bandOfLevel(9, loom), "7-8")
})

test("the highest saved level id is where play resumes", () => {
  assert.deepEqual(levelMark(3), { _tag: "Level", level: 3 })
  assert.equal(highestLevel([]), null)
  assert.equal(highestLevel(stored(["level-2", "level-7", "level-4", "band-5-6"])), 7)
})

test("zero-based staircases: two clean wins in a row step up a level", () => {
  const once = step(at(0, zeroBased), "clean", zeroBased)
  assert.equal(once.level, 0)
  assert.equal(step(once, "clean", zeroBased).level, 1)
})

test("zero-based staircases: a helped win keeps the level and resets the streak", () => {
  const once = step(at(2, zeroBased), "clean", zeroBased)
  const helped = step(once, "okay", zeroBased)
  assert.equal(helped.level, 2)
  assert.equal(step(helped, "clean", zeroBased).level, 2)
})

test("zero-based staircases: two struggles step down, never below the first level", () => {
  assert.equal(step(step(at(3, zeroBased), "struggled", zeroBased), "struggled", zeroBased).level, 2)
  assert.equal(step(step(at(0, zeroBased), "struggled", zeroBased), "struggled", zeroBased).level, 0)
})

test("zero-based staircases: the top level holds", () => {
  assert.equal(step(step(at(9, zeroBased), "clean", zeroBased), "clean", zeroBased).level, 5)
})

test("outcomes come from taps and hints", () => {
  const effort = { spareTaps: 2, struggleTaps: 8 }
  assert.equal(judgeEffort({ taps: 3, fewest: 2, hints: 0 }, effort), "clean")
  assert.equal(judgeEffort({ taps: 6, fewest: 2, hints: 0 }, effort), "okay")
  assert.equal(judgeEffort({ taps: 2, fewest: 2, hints: 1 }, effort), "okay")
  assert.equal(judgeEffort({ taps: 2, fewest: 2, hints: 2 }, effort), "struggled")
  assert.equal(judgeEffort({ taps: 20, fewest: 2, hints: 0 }, effort), "struggled")
})

test("saved level ids round-trip and other ids are ignored", () => {
  assert.deepEqual(levelMark(4), { _tag: "Level", level: 4 })
  assert.deepEqual(reachedLevels(stored(["level-2", "age-5-6", "level-x", "level-0", "level-7"])), [2, 7])
})

const ranges: Ladder = {
  minLevel: 1,
  maxLevel: 8,
  upAfter: 1,
  downAfter: 1,
  ages: { by: "range", ranges: { "3-4": [1, 2], "5-6": [3, 5], "7-8": [6, 8] }, resume: "bestInBand" }
}

test("the age band follows the highest saved level", () => {
  assert.equal(sessionBand(newLevelSession, [], ranges), "3-4")
  assert.equal(sessionBand(newLevelSession, stored(["level-1", "level-4"]), ranges), "5-6")
  assert.equal(bandOfLevel(8, ranges), "7-8")
  assert.equal(bandOfLevel(99, ranges), "7-8")
})

test("a band starts at its first level or where the child got to inside it", () => {
  assert.equal(ageStartLevel("5-6", [], ranges), 3)
  assert.equal(ageStartLevel("5-6", stored(["level-1", "level-4"]), ranges), 4)
  assert.equal(ageStartLevel("3-4", stored(["level-7"]), ranges), 1)
  assert.equal(ageStartLevel("7-8", stored(["level-3", "level-6", "level-8"]), ranges), 8)
})

test("the chip cycles through the bands and shows them with a dash", () => {
  assert.equal(nextAgeBand("3-4"), "5-6")
  assert.equal(nextAgeBand("5-6"), "7-8")
  assert.equal(nextAgeBand("7-8"), "3-4")
  assert.equal(ageBandLabel("5-6"), "5–6")
})

test("lantern ladders step up after clean rounds and down after one round with many mistakes", () => {
  const ladder = AppConfig.lanternRipple.ladder
  const round = (level: number, wins: number, mistakes: number) =>
    stepStaircase({ level, wins, struggles: 0 }, judgeRound(mistakes, ladder), ladder)
  assert.deepEqual(round(3, 0, 0), { state: { level: 3, wins: 1, struggles: 0 }, move: "stay" })
  assert.deepEqual(round(3, 1, 0), { state: { level: 4, wins: 0, struggles: 0 }, move: "up" })
  assert.deepEqual(round(3, 1, 1), { state: { level: 3, wins: 0, struggles: 0 }, move: "stay" })
  assert.deepEqual(round(3, 1, 2), { state: { level: 2, wins: 0, struggles: 0 }, move: "down" })
})

test("switch ladders stay inside their levels", () => {
  const ladder = AppConfig.switchTrack.ladder
  const round = (level: number, mistakes: number) =>
    stepStaircase({ level, wins: 0, struggles: 0 }, judgeRound(mistakes, ladder), ladder)
  assert.equal(round(1, 5).state.level, 1)
  assert.equal(round(8, 0).state.level, 8)
  assert.equal(round(8, 0).move, "stay")
})

test("tint rules keep counting at the edges and keep wins through an okay round", () => {
  const rules = AppConfig.tintScale.ladder
  const start = { level: 3, wins: 0, struggles: 0 }
  const once = step(start, "clean", rules)
  assert.deepEqual(once, { level: 3, wins: 1, struggles: 0 })
  assert.deepEqual(step(once, "clean", rules), { level: 4, wins: 0, struggles: 0 })
  const slip = step(start, "struggled", rules)
  assert.deepEqual(slip, { level: 3, wins: 0, struggles: 1 })
  assert.deepEqual(step(slip, "struggled", rules), { level: 2, wins: 0, struggles: 0 })
  assert.deepEqual(step({ level: 1, wins: 0, struggles: 1 }, "struggled", rules), { level: 1, wins: 0, struggles: 2 })
  assert.deepEqual(step({ level: 9, wins: 1, struggles: 0 }, "clean", rules), { level: 9, wins: 2, struggles: 0 })
  assert.deepEqual(step({ level: 4, wins: 1, struggles: 1 }, "okay", rules), { level: 4, wins: 1, struggles: 0 })
})

test("tint outcomes count mistakes and hints together", () => {
  const rules = AppConfig.tintScale.ladder
  assert.equal(judgeRound(0 + 0, rules), "clean")
  assert.equal(judgeRound(1 + 0, rules), "okay")
  assert.equal(judgeRound(1 + 1, rules), "struggled")
})

test("tint age bands set the starting level and the saved level comes back", () => {
  const ladder = AppConfig.tintScale.ladder
  assert.equal(bandOfLevel(ageStartLevel("3-4", [], ladder), ladder), "3-4")
  assert.equal(bandOfLevel(ageStartLevel("5-6", [], ladder), ladder), "5-6")
  assert.equal(bandOfLevel(ageStartLevel("7-8", [], ladder), ladder), "7-8")
  assert.equal(highestLevel(stored(["level-2", "level-5", "level-3", "other"])), 5)
})

test("beat rules step up after two wins, down after two misses and skip quiet phrases", () => {
  const rules: StaircaseRules = {
    minLevel: 1,
    maxLevel: 5,
    upAfter: 2,
    downAfter: 2,
    afterOkay: "keepAll",
    atEdge: "count"
  }
  const start = { level: 2, wins: 0, struggles: 0 }
  const once = stepStaircase(start, CueOutcomes.win, rules)
  assert.deepEqual(once, { state: { level: 2, wins: 1, struggles: 0 }, move: "stay" })
  assert.deepEqual(stepStaircase(once.state, "clean", rules), {
    state: { level: 3, wins: 0, struggles: 0 },
    move: "up"
  })
  const missed = step(start, CueOutcomes.miss, rules)
  assert.deepEqual(stepStaircase(missed, "struggled", rules), {
    state: { level: 1, wins: 0, struggles: 0 },
    move: "down"
  })
  assert.deepEqual(step(missed, "clean", rules), { level: 2, wins: 1, struggles: 0 })
  assert.deepEqual(stepStaircase(once.state, CueOutcomes.skip, rules), { state: once.state, move: "stay" })
  assert.equal(step({ level: 5, wins: 1, struggles: 0 }, "clean", rules).level, 5)
  assert.equal(step({ level: 1, wins: 0, struggles: 1 }, "struggled", rules).level, 1)
})

test("story rules step up after two smooth stories and down after two struggles", () => {
  const rules = AppConfig.storyStrips.ladder
  const one = stepStaircase({ level: 2, wins: 0, struggles: 0 }, "clean", rules)
  assert.equal(one.move, "stay")
  const two = stepStaircase(one.state, "clean", rules)
  assert.deepEqual(two, { state: { level: 3, wins: 0, struggles: 0 }, move: "up" })
  const hard = stepStaircase(step(two.state, "struggled", rules), "struggled", rules)
  assert.deepEqual(hard, { state: { level: 2, wins: 0, struggles: 0 }, move: "down" })
  assert.equal(step({ level: 6, wins: 1, struggles: 0 }, "clean", rules).level, 6)
  assert.equal(step({ level: 1, wins: 0, struggles: 1 }, "struggled", rules).level, 1)
  assert.deepEqual(step({ level: 3, wins: 1, struggles: 0 }, "okay", rules), { level: 3, wins: 0, struggles: 0 })
})

const sneaky = AppConfig.sneakyShades.ladder

test("sneaky rules step up after two successes and down after two struggles, ignoring neutral rounds", () => {
  let stair = at(3, sneaky)
  stair = step(stair, StairOutcomes.success, sneaky)
  assert.equal(stair.level, 3)
  stair = step(stair, StairOutcomes.success, sneaky)
  assert.equal(stair.level, 4)
  stair = step(stair, StairOutcomes.struggle, sneaky)
  stair = step(stair, StairOutcomes.neutral, sneaky)
  assert.equal(stair.level, 4)
  stair = step(stair, StairOutcomes.struggle, sneaky)
  assert.equal(stair.level, 3)
  stair = step(stair, StairOutcomes.success, sneaky)
  stair = step(stair, StairOutcomes.struggle, sneaky)
  stair = step(stair, StairOutcomes.success, sneaky)
  assert.equal(stair.level, 3)
})

test("sneaky rules stay inside their levels and reset the counts there", () => {
  let stair = at(sneaky.maxLevel, sneaky)
  for (let index = 0; index < 6; index++) {
    stair = step(stair, "clean", sneaky)
  }
  assert.equal(stair.level, sneaky.maxLevel)
  assert.deepEqual(step({ level: sneaky.maxLevel, wins: 1, struggles: 0 }, "clean", sneaky), {
    level: sneaky.maxLevel,
    wins: 0,
    struggles: 0
  })
  for (let index = 0; index < 40; index++) {
    stair = step(stair, "struggled", sneaky)
  }
  assert.equal(stair.level, sneaky.minLevel)
  assert.equal(at(99, sneaky).level, sneaky.maxLevel)
})

test("sneaky bands start where each band's levels begin", () => {
  assert.equal(sessionBand(newLevelSession, stored(["level-1"]), sneaky), "3-4")
  assert.equal(sessionBand(newLevelSession, stored(["level-5"]), sneaky), "5-6")
  assert.equal(sessionBand(newLevelSession, stored(["level-11"]), sneaky), "7-8")
  assert.equal(highestLevel(stored(["level-2", "level-9", "other", "level-4"])), 9)
  assert.equal(highestLevel([]) ?? 0, 0)
})
