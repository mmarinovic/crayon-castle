import { AppConfig } from "../src/config.ts"
import { ageStartLevel } from "../src/engine/level-session.ts"
import assert from "node:assert/strict"
import { test } from "bun:test"
import { AgeBands } from "../src/domain/age-band.ts"
import {
  castleSquiggle,
  challengeFor,
  ChallengeThings,
  cleanCaption,
  currentPrompt,
  firstSquiggler,
  otherPlayer,
  pointsUpTo,
  promptsFor,
  roundChallenge,
  smoothPath,
  TalkPrompts,
  turnPlayer
} from "../src/engine/squiggle-together.ts"
import { seededRandom } from "../src/engine/random.ts"
import { pathLength } from "../src/engine/geometry.ts"

test("turns swap between the two players", () => {
  assert.equal(otherPlayer("star"), "heart")
  assert.equal(otherPlayer("heart"), "star")
})

test("little ones start with the grown-up drawing the squiggle", () => {
  assert.equal(firstSquiggler("3-4"), "heart")
  assert.equal(firstSquiggler("5-6"), "star")
  assert.deepEqual(
    AgeBands.map((band) => ageStartLevel(band, [], AppConfig.squiggleTogether.ladder)),
    [1, 2, 3]
  )
})

test("talk prompts rotate each round and never repeat within a round", () => {
  const first = promptsFor(0, 3)
  const second = promptsFor(1, 3)
  assert.equal(first.length, 3)
  assert.equal(new Set(first).size, 3)
  assert.notDeepEqual(first, second)
  assert.ok([...first, ...second].every((prompt) => TalkPrompts.includes(prompt)))
})

test("a challenge picks different things", () => {
  const things = challengeFor(seededRandom(3), 3)
  assert.equal(things.length, 3)
  assert.equal(new Set(things).size, 3)
  assert.ok(things.every((thing) => ChallengeThings.includes(thing)))
})

test("the castle squiggle stays inside the paper and is the same for the same seed", () => {
  const shape = { turns: 5, margin: 0.15, samples: 10 }
  const one = castleSquiggle(seededRandom(42), shape)
  const two = castleSquiggle(seededRandom(42), shape)
  assert.deepEqual(one, two)
  assert.equal(one.length, 5 * 10 + 1)
  assert.ok(one.every((point) => point.x >= 0.075 && point.x <= 0.925 && point.y >= 0.075 && point.y <= 0.925))
  assert.ok(pathLength(one) > 0.5)
})

test("a smooth path passes through its control points", () => {
  const controls = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 }
  ]
  const path = smoothPath(controls, 4)
  assert.deepEqual(path[0], controls[0])
  assert.deepEqual(path[4], controls[1])
  assert.deepEqual(path.at(-1), controls[2])
})

test("tracing a part of a path stops at the right length", () => {
  const line = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 }
  ]
  assert.equal(pathLength(line), 20)
  assert.deepEqual(pointsUpTo(line, 5), [
    { x: 0, y: 0 },
    { x: 5, y: 0 }
  ])
  assert.deepEqual(pointsUpTo(line, 15).at(-1), { x: 10, y: 5 })
  assert.equal(pointsUpTo(line, 99).length, 3)
  assert.deepEqual(pointsUpTo([], 4), [])
})

test("captions are tidied and kept short", () => {
  assert.equal(cleanCaption("  A   happy\n dog", 40), "A happy dog")
  assert.equal(cleanCaption("abcdef", 3), "abc")
})

test("the squiggler draws the squiggle and the other player draws the picture", () => {
  assert.equal(turnPlayer("squiggle", "star"), "star")
  assert.equal(turnPlayer("handover", "star"), "heart")
  assert.equal(turnPlayer("picture", "heart"), "star")
})

test("the talk prompt is the one asked, or the round's first prompt", () => {
  assert.equal(currentPrompt("feel", 0, 3), "feel")
  assert.equal(currentPrompt(null, 0, 3), promptsFor(0, 3)[0])
  assert.equal(currentPrompt(null, 1, 3), promptsFor(1, 3)[0])
})

test("a round's challenge comes from its seed", () => {
  assert.deepEqual(roundChallenge(5, 7, 3), challengeFor(seededRandom(12), 3))
  assert.deepEqual(roundChallenge(5, 7, 3), roundChallenge(5, 7, 3))
  assert.equal(new Set(roundChallenge(9, 7, 3)).size, 3)
})
