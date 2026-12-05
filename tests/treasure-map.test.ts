import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  addPick,
  canHide,
  canHideAt,
  clueAt,
  cluesFor,
  dealRound,
  gateCell,
  hintGlow,
  hintPoint,
  kindsIn,
  landmarkOf,
  manhattan,
  neighbors,
  pathTap,
  pathTo,
  relationCells,
  turnCell,
  turnedSize
} from "../src/engine/treasure-map.ts"
import type { Garden, TreasureLevel, TreasureRound } from "../src/engine/treasure-map.ts"
import { seededRandom } from "../src/engine/random.ts"

const garden: Garden = {
  cols: 3,
  rows: 3,
  things: ["hedge", null, "tree", null, "pond", null, "bench", null, null]
}

test("the gate is in the middle of the bottom row", () => {
  assert.equal(gateCell(garden), 7)
  assert.equal(gateCell({ cols: 4, rows: 3 }), 10)
})

test("neighbors stay inside the garden", () => {
  assert.deepEqual(
    [...neighbors(garden, 0)].sort((a, b) => a - b),
    [1, 3]
  )
  assert.deepEqual(
    [...neighbors(garden, 4)].sort((a, b) => a - b),
    [1, 3, 5, 7]
  )
})

test("spatial words point at the right cells", () => {
  assert.deepEqual(relationCells(garden, { relation: "under", thing: "tree" }), [2])
  assert.deepEqual(relationCells(garden, { relation: "on", thing: "bench" }), [6])
  assert.deepEqual(relationCells(garden, { relation: "on", thing: "tree" }), [])
  assert.deepEqual(relationCells(garden, { relation: "behind", thing: "pond" }), [1])
  assert.deepEqual(relationCells(garden, { relation: "left", thing: "pond" }), [3])
  assert.deepEqual(relationCells(garden, { relation: "right", thing: "pond" }), [5])
  assert.deepEqual(relationCells(garden, { relation: "behind", thing: "bench" }), [3])
  assert.deepEqual(relationCells(garden, { relation: "behind", thing: "hedge" }), [])
  assert.deepEqual(
    [...relationCells(garden, { relation: "next", thing: "pond" })].sort((a, b) => a - b),
    [1, 3, 5, 7]
  )
})

test("clues only name a single spot", () => {
  for (let index = 0; index < garden.things.length; index++) {
    for (const clue of cluesFor(garden, index)) {
      assert.deepEqual(relationCells(garden, clue), [index])
    }
  }
  assert.deepEqual(cluesFor(garden, 4), [])
  assert.ok(cluesFor(garden, 2).some((clue) => clue.relation === "under"))
})

test("treasure can hide under trees but not in ponds", () => {
  assert.ok(canHide(garden, 2))
  assert.ok(!canHide(garden, 4))
  assert.ok(canHide(garden, 1))
})

test("paths walk one step at a time from the gate to the treasure", () => {
  const grid = { cols: 5, rows: 4 }
  const path = pathTo(grid, gateCell(grid), 0, seededRandom(7))
  assert.equal(path[0], 17)
  assert.equal(path.at(-1), 0)
  assert.equal(path.length, manhattan(grid, 17, 0) + 1)
  path.slice(1).forEach((cell, index) => assert.equal(manhattan(grid, path[index] ?? -1, cell), 1))
  assert.equal(pathTap(path, 1, path[1] ?? -1), "step")
  assert.equal(pathTap(path, 1, path[0] ?? -1), "walked")
  assert.equal(pathTap(path, path.length - 1, path.at(-1) ?? -1), "arrived")
  assert.equal(pathTap(path, 1, 4), "wrong")
})

test("turning the map moves cells like turning paper", () => {
  const grid = { cols: 4, rows: 3 }
  assert.deepEqual(turnedSize(grid, 1), { cols: 3, rows: 4 })
  assert.deepEqual(turnCell(grid, { col: 0, row: 0 }, 1), { col: 2, row: 0 })
  assert.deepEqual(turnCell(grid, { col: 0, row: 0 }, 2), { col: 3, row: 2 })
  assert.deepEqual(turnCell(grid, { col: 0, row: 0 }, 3), { col: 0, row: 3 })
  assert.deepEqual(turnCell(grid, { col: 3, row: 2 }, 0), { col: 3, row: 2 })
})

test("every dealt round has a hideable treasure, a true clue and a walkable path", () => {
  const levels: ReadonlyArray<TreasureLevel> = [
    { cols: 3, rows: 3, things: 3, map: "picture", turns: [0], task: "find" },
    { cols: 3, rows: 3, things: 4, map: "picture", turns: [0], task: "path" },
    { cols: 5, rows: 4, things: 7, map: "symbol", turns: [1, 3], task: "path" }
  ]
  for (const level of levels) {
    for (let seed = 1; seed < 80; seed++) {
      const round = dealRound(level, seededRandom(seed))
      assert.equal(round.garden.things.filter((thing) => thing !== null).length, level.things)
      assert.equal(round.garden.things[gateCell(round.garden)], null)
      assert.notEqual(round.treasure, gateCell(round.garden))
      assert.ok(canHide(round.garden, round.treasure))
      assert.deepEqual(relationCells(round.garden, round.clue), [round.treasure])
      assert.ok(level.turns.includes(round.turn))
      assert.equal(round.path[0], gateCell(round.garden))
      assert.equal(round.path.at(-1), round.treasure)
      if (level.task === "path") {
        assert.ok(round.path.length >= 3)
      }
      const kinds = round.garden.things.filter((thing) => thing !== null)
      assert.equal(new Set(kinds).size, kinds.length)
    }
  }
})

const rules = { hintAfter: 2, maxHints: 2 }

const round: TreasureRound = {
  garden: { cols: 3, rows: 3, things: ["tree", null, "rock", null, null, "bench", null, null, null] },
  treasure: 3,
  clue: { relation: "next", thing: "tree" },
  turn: 0,
  path: [7, 4, 3]
}

test("the gate is never a hiding place", () => {
  const gate = gateCell(round.garden)
  assert.equal(canHide(round.garden, gate), true)
  assert.equal(canHideAt(round.garden, gate), false)
  assert.equal(canHideAt(round.garden, 0), canHide(round.garden, 0))
})

test("the treasure tells its own clue and other cells tell their first one", () => {
  assert.deepEqual(clueAt(round, 3), round.clue)
  assert.deepEqual(clueAt(round, 4), cluesFor(round.garden, 4)[0] ?? null)
})

test("the map key lists the kinds in the garden in key order", () => {
  assert.deepEqual(kindsIn(round.garden), ["tree", "bench", "rock"])
  assert.equal(landmarkOf(round), 0)
})

test("a pick is added once", () => {
  assert.deepEqual(addPick([1], 2), [1, 2])
  assert.deepEqual(addPick([1, 2], 2), [1, 2])
})

test("find hints glow the landmark, then point at the treasure", () => {
  const search = { task: "find" as const, walked: 1, mistakes: 0, hints: 0 }
  assert.deepEqual(hintGlow(round, search, rules), [])
  assert.deepEqual(hintGlow(round, { ...search, hints: 1 }, rules), [0])
  assert.equal(hintPoint(round, { ...search, hints: 1 }, rules), null)
  assert.equal(hintPoint(round, { ...search, hints: 2 }, rules), 3)
})

test("path hints glow the next step after enough mistakes or hints", () => {
  const search = { task: "path" as const, walked: 1, mistakes: 0, hints: 1 }
  assert.deepEqual(hintGlow(round, search, rules), [])
  assert.deepEqual(hintGlow(round, { ...search, mistakes: 2 }, rules), [4])
  assert.deepEqual(hintGlow(round, { ...search, hints: 2 }, rules), [4])
  assert.equal(hintPoint(round, { ...search, hints: 2, walked: 2 }, rules), 3)
})
