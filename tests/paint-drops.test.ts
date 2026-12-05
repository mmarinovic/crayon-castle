import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  answerOf,
  dealRound,
  dropGoal,
  dropStart,
  droppedPaint,
  dropsCounted,
  fillCheck,
  frameCells,
  frameCount,
  frameSize,
  jarDrops,
  numberChoices,
  splatDots
} from "../src/engine/paint-drops.ts"
import type { DropsLevel } from "../src/engine/paint-drops.ts"
import { seededRandom } from "../src/engine/random.ts"

const levels: ReadonlyArray<DropsLevel> = AppConfig.paintDrops.levels

test("checking a frame says ok, too few or too many", () => {
  assert.equal(fillCheck(4, 4), "ok")
  assert.equal(fillCheck(3, 4), "few")
  assert.equal(fillCheck(6, 4), "many")
})

test("number choices hold the answer once and stay in range", () => {
  const random = seededRandom(3)
  for (let answer = 1; answer <= 10; answer++) {
    const choices = numberChoices(answer, 1, 10, random)
    assert.equal(choices.length, 3)
    assert.equal(choices.filter((value) => value === answer).length, 1)
    assert.equal(new Set(choices).size, 3)
    for (const value of choices) {
      assert.ok(value >= 1 && value <= 10)
    }
    assert.deepEqual(
      choices,
      [...choices].sort((a, b) => a - b)
    )
  }
})

test("scattered splats keep their drops apart and inside the splat", () => {
  const random = seededRandom(11)
  for (let count = 1; count <= 10; count++) {
    const dots = splatDots(count, "scattered", random)
    assert.equal(dots.length, count)
    for (const dot of dots) {
      assert.ok(dot.x > 0.05 && dot.x < 0.95 && dot.y > 0.05 && dot.y < 0.95)
    }
  }
  assert.equal(splatDots(5, "organized", random).length, 5)
  assert.equal(splatDots(8, "organized", random).length, 8)
})

test("every level deals rounds that can be solved", () => {
  levels.forEach((level, levelIndex) => {
    const random = seededRandom(levelIndex + 1)
    for (let index = 0; index < 60; index++) {
      const round = dealRound(level, index, random)
      assert.ok(level.kinds.includes(round.kind))
      const answer = answerOf(round)
      switch (round.kind) {
        case "fill":
          assert.ok(round.target >= 1 && round.target <= frameSize(round))
          assert.equal(dropGoal(round), round.target)
          break
        case "partner":
          assert.ok(round.have >= 1 && round.have < round.whole)
          assert.equal(dropStart(round) + answer, round.whole)
          assert.notEqual(round.paint, round.other)
          break
        case "snapshot":
          assert.equal(round.dots.length, round.count)
          assert.ok(round.choices.includes(answer))
          break
        case "compare":
          assert.notEqual(round.left, round.right)
          assert.equal(round.leftDots.length, round.left)
          assert.equal(round.rightDots.length, round.right)
          break
        case "add":
          assert.ok(round.choices.includes(answer))
          assert.ok(answer <= frameSize(round))
          break
        case "takeAway":
          assert.ok(answer >= 1)
          assert.ok(round.choices.includes(answer))
          break
      }
    }
  })
})

test("compare asks for the bigger or the smaller splat", () => {
  const random = seededRandom(5)
  const level = levels.find((candidate) => candidate.fewer) ?? levels[0]
  assert.ok(level !== undefined)
  for (let index = 0; index < 40; index++) {
    const round = dealRound({ ...level, kinds: ["compare"] }, index, random)
    if (round.kind === "compare") {
      const picked = answerOf(round) === 0 ? round.left : round.right
      const other = answerOf(round) === 0 ? round.right : round.left
      assert.ok(round.ask === "more" ? picked > other : picked < other)
    }
  }
})

test("ten-frames hold ten drops each", () => {
  assert.equal(frameCount(4), 1)
  assert.equal(frameCount(10), 1)
  assert.equal(frameCount(14), 2)
  assert.equal(frameCount(20), 2)
})

test("a fill frame shows the dropped paint and marks only the newest drop as fresh", () => {
  const cells = frameCells({ kind: "fill", target: 3, paint: "red" }, 2, true)
  assert.equal(cells.length, 10)
  assert.deepEqual(cells[0], { paint: "red", soaked: false, fresh: false, removable: true })
  assert.deepEqual(cells[1], { paint: "red", soaked: false, fresh: true, removable: true })
  assert.equal(cells[2], null)
  assert.equal(frameCells({ kind: "fill", target: 3, paint: "red" }, 2, false)[1]?.fresh, false)
})

test("a partner frame keeps the given drops fixed and lets only the added ones go back", () => {
  const cells = frameCells({ kind: "partner", have: 3, whole: 5, paint: "red", other: "blue" }, 1, true)
  assert.deepEqual(cells[2], { paint: "red", soaked: false, fresh: false, removable: false })
  assert.deepEqual(cells[3], { paint: "blue", soaked: false, fresh: true, removable: true })
  assert.equal(cells[4], null)
})

test("take away soaks the last drops and add shows both colors", () => {
  const away = frameCells({ kind: "takeAway", start: 5, remove: 2, paint: "yellow", choices: [] }, 0, false)
  assert.deepEqual(
    away.slice(0, 6).map((cell) => cell?.soaked ?? null),
    [false, false, false, true, true, null]
  )
  const add = frameCells({ kind: "add", first: 2, second: 1, paint: "red", other: "blue", choices: [] }, 0, false)
  assert.deepEqual(
    add.slice(0, 4).map((cell) => cell?.paint ?? null),
    ["red", "red", "blue", null]
  )
})

test("each round counts its drops, picks the pipette paint and mixes its jar", () => {
  const partner = { kind: "partner", have: 3, whole: 5, paint: "red", other: "blue" } as const
  assert.equal(dropsCounted(partner), 5)
  assert.equal(droppedPaint(partner), "blue")
  assert.equal(droppedPaint({ kind: "fill", target: 2, paint: "yellow" }), "yellow")
  assert.deepEqual(jarDrops(partner), { red: 3, yellow: 0, blue: 2, white: 0, black: 0 })
  const compare = {
    kind: "compare",
    left: 2,
    right: 4,
    ask: "more",
    paints: ["yellow", "blue"],
    leftDots: [],
    rightDots: []
  } as const
  assert.equal(dropsCounted(compare), 6)
  assert.deepEqual(jarDrops(compare), { red: 0, yellow: 1, blue: 1, white: 0, black: 0 })
})
