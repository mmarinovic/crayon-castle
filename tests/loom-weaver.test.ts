import assert from "node:assert/strict"
import { test } from "bun:test"
import { LoomLevels, LoomPoolColors, LoomThreads } from "../src/constants/loom-weaver.ts"
import {
  countFillings,
  firstOpen,
  generateLoomRound,
  growRibbon,
  hasSingleAnswer,
  isGrowing,
  isIsomorphic,
  isPeriodic,
  isWoven,
  matrixRules,
  missingSlots,
  rowStarts
} from "../src/engine/loom-weaver.ts"
import type { LoomRound } from "../src/engine/loom-weaver.ts"
import { seededRandom } from "../src/engine/random.ts"

const Seeds = 150

const roundsOf = (level: number): Array<LoomRound> =>
  Array.from({ length: Seeds }, (_, seed) =>
    generateLoomRound(LoomLevels[level] ?? LoomLevels[0]!, LoomPoolColors, seededRandom(seed * 7919 + level))
  )

test("periodic, growing and translated ribbons are recognised", () => {
  assert.ok(isPeriodic(["r", "b", "r", "b", "r", "b"]))
  assert.ok(isPeriodic(["r", "r", "b", "r", "r", "b"]))
  assert.ok(!isPeriodic(["r", "b", "b", "r", "r", "b"]))
  assert.deepEqual(growRibbon("r", "b", 3), ["r", "b", "r", "r", "b", "r", "r", "r", "b"])
  assert.ok(isGrowing(growRibbon("r", "b", 4)))
  assert.ok(!isGrowing(["r", "b", "r", "b"]))
  assert.ok(isIsomorphic(["y", "p", "p", "y", "p", "p"], ["r", "b", "b", "r", "b", "b"]))
  assert.ok(!isIsomorphic(["y", "y", "p", "y", "p", "p"], ["r", "b", "b", "r", "b", "b"]))
  assert.ok(!isIsomorphic(["y", "y", "y", "y", "y", "y"], ["r", "b", "b", "r", "b", "b"]))
})

test("matrix rules find cyclic shifts and color mixes", () => {
  assert.ok(matrixRules(["r", "y", "b", "y", "b", "r", "b", "r", "y"], []).includes("latin"))
  const mixes = LoomPoolColors.mixes
  assert.ok(
    matrixRules(["red", "yellow", "orange", "blue", "yellow", "green", "red", "blue", "purple"], mixes).includes(
      "rows-mix"
    )
  )
  assert.deepEqual(matrixRules(["r", "y", "b", "r", "b", "y", "y", "r", "r"], []), [])
})

test("a pattern with two possible answers is caught", () => {
  const round: LoomRound = {
    kind: "repeat",
    rows: [6],
    answer: ["r", "b", "r", "b", "r", "b"],
    given: [true, false, false, false, false, false],
    reference: [],
    palette: ["r", "b"]
  }
  assert.ok(countFillings(round, []) > 1)
  assert.ok(!hasSingleAnswer(round, []))
})

test("every generated pattern on every level has exactly one correct answer", () => {
  LoomLevels.forEach((spec, level) => {
    for (const round of roundsOf(level)) {
      assert.ok(spec.kinds.includes(round.kind))
      assert.ok(missingSlots(round).length >= 1, `level ${level + 1} has a slot to weave`)
      assert.ok(hasSingleAnswer(round, LoomPoolColors.mixes), `level ${level + 1} ${round.answer.join(",")}`)
      assert.equal(countFillings(round, LoomPoolColors.mixes, 5), 1)
      assert.equal(
        round.rows.reduce((sum, row) => sum + row, 0),
        round.answer.length
      )
    }
  })
})

test("translation rounds weave the reference structure in a new set of colors", () => {
  for (const round of roundsOf(3)) {
    assert.equal(round.kind, "translate")
    assert.ok(isIsomorphic(round.answer, round.reference))
    assert.ok(round.palette.every((color) => !round.reference.includes(color)))
  }
})

test("generated colors all have a thread to draw and play", () => {
  const ids = new Set(LoomThreads.map((thread) => thread.id))
  LoomLevels.forEach((_, level) => {
    for (const round of roundsOf(level).slice(0, 20)) {
      for (const color of [...round.answer, ...round.palette, ...round.reference]) {
        assert.ok(ids.has(color), color)
      }
    }
  })
})

test("levels grow harder from simple ribbons to woven matrices", () => {
  assert.deepEqual(LoomLevels[0]?.kinds, ["repeat"])
  assert.ok(LoomLevels.slice(3, 6).every((spec) => spec.kinds.includes("translate") || spec.kinds.includes("grow")))
  assert.ok(LoomLevels.slice(6).every((spec) => spec.kinds.includes("matrix")))
})

test("weaving moves to the next open slot and finishes when every slot matches", () => {
  const round = roundsOf(1)[0]!
  const placed = round.answer.map((): string | null => null)
  const first = firstOpen(round, placed)
  assert.equal(first, missingSlots(round)[0])
  const done = round.answer.map((color, index) => (round.given[index] ? null : color))
  assert.ok(isWoven(round, done))
  assert.equal(firstOpen(round, done), null)
})

test("row starts follow the row lengths", () => {
  assert.deepEqual(rowStarts([2, 3, 4]), [0, 2, 5])
  assert.deepEqual(rowStarts([6]), [0])
})
