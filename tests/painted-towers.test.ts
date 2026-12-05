import assert from "node:assert/strict"
import { test } from "bun:test"
import {
  addBlock,
  blockCount,
  CubeNets,
  emptyStructure,
  foldNormals,
  frontView,
  makeTowerPuzzle,
  matchesViews,
  neededTurn,
  netTree,
  oppositeCell,
  paintColumn,
  removeBlock,
  sameColumns,
  sameView,
  snapMatches,
  sideView,
  topView,
  TowerLevelCount,
  turn,
  turnBy,
  viewMismatches
} from "../src/engine/painted-towers.ts"

const sample = () => {
  let structure = emptyStructure(2)
  structure = addBlock(structure, 0, 0, "red", 3)
  structure = addBlock(structure, 1, 1, "green", 3)
  structure = addBlock(structure, 1, 1, "blue", 3)
  return structure
}

test("the front view shows the nearest block in each column and hides the ones behind it", () => {
  let structure = emptyStructure(2)
  structure = addBlock(structure, 0, 0, "red", 3)
  structure = addBlock(structure, 0, 1, "green", 3)
  structure = addBlock(structure, 0, 1, "blue", 3)
  assert.deepEqual(frontView(structure, 2), [
    ["blue", null],
    ["red", null]
  ])
  assert.deepEqual(sideView(structure, 2), [
    [null, "blue"],
    ["red", "green"]
  ])
})

test("the top view shows the top block of every stack, with the back row first", () => {
  assert.deepEqual(topView(sample()), [
    [null, "blue"],
    ["red", null]
  ])
})

test("a quarter turn brings the right side to the front", () => {
  const structure = sample()
  assert.ok(sameView(frontView(turn(structure), 2), sideView(structure, 2)))
  assert.deepEqual(turnBy(structure, 4), structure)
  assert.deepEqual(turnBy(structure, -1), turnBy(structure, 3))
  assert.equal(blockCount(turn(structure)), blockCount(structure))
})

test("stacks respect the height limit and lose their top block when removed", () => {
  let structure = emptyStructure(2)
  structure = addBlock(structure, 0, 0, "red", 1)
  structure = addBlock(structure, 0, 0, "blue", 1)
  assert.equal(blockCount(structure), 1)
  assert.equal(blockCount(removeBlock(structure, 0, 0)), 0)
})

const hiddenTower = (hidden: "green" | "purple") => {
  let structure = emptyStructure(2)
  structure = addBlock(structure, 0, 0, "red", 3)
  structure = addBlock(structure, 1, 1, "blue", 3)
  structure = addBlock(structure, 0, 1, hidden, 3)
  return structure
}

test("a block hidden from the front and the side only shows from the top", () => {
  const build = hiddenTower
  const target = build("green")
  const built = build("purple")
  assert.ok(matchesViews(built, target, ["front", "side"], 2))
  assert.ok(!matchesViews(built, target, ["front", "side", "top"], 2))
  assert.deepEqual(viewMismatches(topView(built), topView(target)), [{ row: 0, col: 0 }])
})

test("spin puzzles have one clear answer among the four sides", () => {
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 30; seed++) {
      const puzzle = makeTowerPuzzle(level, 0, seed)
      assert.equal(puzzle.kind, "spin")
      if (puzzle.kind !== "spin") {
        continue
      }
      const matching = [0, 1, 2, 3].filter((turns) =>
        sameView(frontView(turnBy(puzzle.structure, turns), puzzle.height), puzzle.card)
      )
      assert.deepEqual(matching, [puzzle.answer])
    }
  }
})

test("build puzzles are matched by their own target and not by an empty table", () => {
  for (let level = 4; level <= TowerLevelCount; level++) {
    let built = 0
    for (let seed = 1; seed <= 20; seed++) {
      for (const round of [0, 1]) {
        const puzzle = makeTowerPuzzle(level, round, seed)
        if (puzzle.kind !== "build") {
          continue
        }
        built++
        assert.ok(matchesViews(puzzle.target, puzzle.target, puzzle.views, puzzle.height))
        assert.ok(!matchesViews(emptyStructure(puzzle.target.size), puzzle.target, puzzle.views, puzzle.height))
        assert.ok(puzzle.palette.length >= 2)
      }
    }
    assert.ok(built > 0, `level ${level} has build puzzles`)
  }
})

test("ages 7 and 8 mix building with folding cube nets", () => {
  const kinds = new Set([0, 1, 2, 3].map((round) => makeTowerPuzzle(8, round, 7).kind))
  assert.ok(kinds.has("net"))
  assert.ok(kinds.has("build"))
  assert.equal(makeTowerPuzzle(4, 0, 1).kind, "build")
  const seven = makeTowerPuzzle(7, 0, 1)
  assert.equal(seven.kind === "build" ? seven.views.length : 0, 3)
})

test("every cube net folds into six different faces", () => {
  for (const cells of CubeNets) {
    const normals = foldNormals(cells).map((normal) => normal.join(","))
    assert.equal(new Set(normals).size, 6)
    assert.equal(netTree(cells).length, 6)
  }
})

test("in the cross net, the bottom of the cross lands opposite the top of the column", () => {
  const cross = CubeNets[0] ?? []
  assert.equal(oppositeCell(cross, 0), 5)
  assert.equal(oppositeCell(cross, 2), 3)
  assert.equal(oppositeCell(cross, 1), 4)
  for (const cells of CubeNets) {
    for (let index = 0; index < 6; index++) {
      const other = oppositeCell(cells, index)
      assert.notEqual(other, index)
      assert.equal(oppositeCell(cells, other), index)
    }
  }
})

test("a column takes a block of the tool's color, and the eraser lifts the top one", () => {
  const painted = paintColumn(emptyStructure(2), 0, 1, "red", 2)
  assert.equal(blockCount(painted), 1)
  assert.equal(sameColumns(paintColumn(painted, 0, 1, "eraser", 2), emptyStructure(2)), true)
  const full = paintColumn(painted, 0, 1, "blue", 1)
  assert.equal(sameColumns(full, painted), true)
})

test("the needed spin is the short way around to the answer", () => {
  assert.equal(neededTurn(0, 0), null)
  assert.equal(neededTurn(1, 0), "right")
  assert.equal(neededTurn(2, 0), "right")
  assert.equal(neededTurn(3, 0), "left")
  assert.equal(neededTurn(0, 1), "left")
  assert.equal(neededTurn(1, 5), null)
})

test("a snap matches only once the tower is turned to the card", () => {
  for (let round = 0; round < 6; round++) {
    const puzzle = makeTowerPuzzle(1, round, 11)
    if (puzzle.kind !== "spin") {
      continue
    }
    assert.equal(snapMatches(puzzle, puzzle.answer), true)
    assert.equal(snapMatches(puzzle, puzzle.answer + 4), true)
  }
})
