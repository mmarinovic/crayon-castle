import assert from "node:assert/strict"
import { test } from "bun:test"
import { levelMark } from "../src/domain/progress.ts"
import {
  ageStartLevel,
  bandOfLevel,
  finishRound,
  newLevelSession,
  pickAge,
  sameStartForEveryAge,
  sessionBand,
  sessionLevel,
  startSession,
  startsAt
} from "../src/engine/level-session.ts"
import type { Ladder, LevelSession } from "../src/engine/level-session.ts"

const steps: Ladder = {
  minLevel: 1,
  maxLevel: 9,
  upAfter: 2,
  downAfter: 2,
  ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
}

const resuming: Ladder = {
  minLevel: 1,
  maxLevel: 8,
  upAfter: 2,
  downAfter: 2,
  afterOkay: "keepAll",
  atEdge: "count",
  ages: { by: "range", ranges: { "3-4": [1, 3], "5-6": [3, 5], "7-8": [5, 8] }, resume: "bestInBand" }
}

const below: Ladder = {
  minLevel: 1,
  maxLevel: 12,
  upAfter: 2,
  downAfter: 2,
  ages: { by: "range", ranges: { "3-4": [1, 4], "5-6": [4, 8], "7-8": [7, 12] }, resume: "belowBest" }
}

const marks = (...levels: ReadonlyArray<number>) => levels.map(levelMark)

test("a new session starts at the youngest age with nothing saved", () => {
  assert.equal(sessionLevel(newLevelSession, [], steps), 1)
  assert.equal(sessionBand(newLevelSession, [], steps), "3-4")
  assert.equal(sessionLevel(newLevelSession, [], resuming), 1)
  assert.equal(sessionBand(newLevelSession, [], resuming), "3-4")
  assert.equal(sessionLevel(newLevelSession, [], below), 1)
})

test("a new session starts from the highest saved level", () => {
  assert.equal(sessionLevel(newLevelSession, marks(2, 5), steps), 5)
  assert.equal(sessionBand(newLevelSession, marks(2, 5), steps), "5-6")
  assert.equal(sessionLevel(newLevelSession, marks(30), steps), 9)
  assert.equal(sessionBand(newLevelSession, marks(30), steps), "7-8")
})

test("a level ladder by start ages keeps the picked age while the level climbs", () => {
  const session: LevelSession = { band: "3-4", level: 7, wins: 0, struggles: 0 }
  assert.equal(sessionBand(session, [], steps), "3-4")
  assert.equal(sessionBand({ ...newLevelSession, level: 7 }, marks(4), steps), "5-6")
  const same: Ladder = { minLevel: 1, maxLevel: 4, upAfter: 2, downAfter: 2, ages: sameStartForEveryAge(2) }
  assert.equal(sessionBand(newLevelSession, marks(4), same), "3-4")
  assert.equal(bandOfLevel(3, steps), "3-4")
  assert.equal(bandOfLevel(4, steps), "5-6")
})

test("a ladder by age ranges resumes the best level saved in the band", () => {
  assert.equal(sessionBand(newLevelSession, marks(1, 3), resuming), "3-4")
  assert.equal(sessionLevel(newLevelSession, marks(1, 3), resuming), 3)
  assert.equal(sessionBand(newLevelSession, marks(6), resuming), "7-8")
  assert.equal(ageStartLevel("5-6", marks(1, 4, 6), resuming), 4)
  assert.equal(ageStartLevel("5-6", marks(1, 2), resuming), 3)
})

test("a ladder by age ranges keeps the picked age while the level moves", () => {
  const session: LevelSession = { band: "3-4", level: 6, wins: 0, struggles: 0 }
  assert.equal(sessionBand(session, [], resuming), "3-4")
  assert.equal(sessionLevel(session, [], resuming), 6)
})

test("a ladder that resumes below the best starts one level lower within the age", () => {
  assert.equal(sessionBand(newLevelSession, marks(4), below), "5-6")
  assert.equal(sessionLevel(newLevelSession, marks(4), below), 4)
  assert.equal(ageStartLevel("3-4", marks(4), below), 3)
  assert.equal(ageStartLevel("5-6", marks(10), below), 8)
  assert.equal(ageStartLevel("7-8", [], below), 7)
})

test("picking an age starts that age's level with no streak", () => {
  assert.deepEqual(pickAge("5-6", marks(8), steps), { band: "5-6", level: 4, wins: 0, struggles: 0 })
  assert.deepEqual(pickAge("7-8", marks(6), resuming), { band: "7-8", level: 6, wins: 0, struggles: 0 })
  assert.deepEqual(pickAge("7-8", [], resuming), { band: "7-8", level: 5, wins: 0, struggles: 0 })
})

test("starting a session pins the level and age it will play", () => {
  assert.deepEqual(startSession(newLevelSession, marks(5), steps), { band: "5-6", level: 5, wins: 0, struggles: 0 })
  assert.deepEqual(startSession({ ...newLevelSession, wins: 1 }, [], resuming), {
    band: "3-4",
    level: 1,
    wins: 1,
    struggles: 0
  })
})

test("clean rounds climb one level after the streak", () => {
  const first = finishRound(newLevelSession, [], "clean", steps)
  assert.deepEqual(first, { session: { band: "3-4", level: 1, wins: 1, struggles: 0 }, move: "stay" })
  const second = finishRound(first.session, [], "clean", steps)
  assert.deepEqual(second, { session: { band: "3-4", level: 2, wins: 0, struggles: 0 }, move: "up" })
})

test("struggled rounds step down one level after the streak", () => {
  const start: LevelSession = { band: "5-6", level: 4, wins: 1, struggles: 1 }
  assert.deepEqual(finishRound(start, [], "struggled", steps), {
    session: { band: "5-6", level: 3, wins: 0, struggles: 0 },
    move: "down"
  })
})

test("a ladder by age ranges keeps the age when it climbs past the band", () => {
  const start: LevelSession = { band: "3-4", level: 3, wins: 1, struggles: 0 }
  assert.deepEqual(finishRound(start, [], "clean", resuming), {
    session: { band: "3-4", level: 4, wins: 0, struggles: 0 },
    move: "up"
  })
})

test("a round finishes from the saved level when the session has not started", () => {
  const round = finishRound({ ...newLevelSession, wins: 1 }, marks(5), "clean", steps)
  assert.deepEqual(round, { session: { band: "5-6", level: 6, wins: 0, struggles: 0 }, move: "up" })
})

test("every age can share one start", () => {
  const list: Ladder = { minLevel: 1, maxLevel: 4, upAfter: 2, downAfter: 2, ages: sameStartForEveryAge(2) }
  assert.equal(sessionLevel(newLevelSession, [], list), 2)
  assert.equal(sessionLevel(newLevelSession, marks(4), list), 4)
})
