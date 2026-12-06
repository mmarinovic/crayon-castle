import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  cellAt,
  cellCenter,
  dragTrail,
  isMazeDone,
  isOpen,
  makeMaze,
  mazeLevel,
  mazeWalls,
  pressTrail,
  solveMaze
} from "../src/engine/maze.ts"

const config = AppConfig.maze

test("every level has a maze that reaches every cell and can be solved", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    for (const seed of [1, 42, 9001]) {
      const maze = makeMaze(level, seed)
      const spec = mazeLevel(level)
      assert.equal(maze.columns, spec.columns)
      assert.equal(maze.rows, spec.rows)
      const path = solveMaze(maze)
      assert.equal(path[0], maze.start)
      assert.equal(path.at(-1), maze.exit)
      path.slice(1).forEach((cell, index) => assert.ok(isOpen(maze, path[index] ?? -1, cell)))
    }
  }
})

test("mazes grow with the level", () => {
  const sizes = config.levels.map((level) => level.columns * level.rows)
  sizes.slice(1).forEach((size, index) => assert.ok(size > (sizes[index] ?? 0)))
  assert.equal(config.levels.length, config.ladder.maxLevel)
})

test("the same seed draws the same maze", () => {
  assert.deepEqual(makeMaze(4, 7), makeMaze(4, 7))
  assert.notDeepEqual(makeMaze(4, 7), makeMaze(4, 8))
})

test("a line starts only at the start or on the line drawn so far", () => {
  const maze = makeMaze(3, 5)
  assert.deepEqual(pressTrail(maze, [], cellCenter(maze, maze.start)), [maze.start])
  assert.equal(pressTrail(maze, [], cellCenter(maze, maze.exit)), null)
  const path = solveMaze(maze)
  assert.deepEqual(pressTrail(maze, path.slice(0, 3), cellCenter(maze, path[1] ?? 0)), path.slice(0, 2))
  assert.equal(pressTrail(maze, [], { x: 1.2, y: 0.5 }), null)
})

test("dragging along the corridor reaches the exit, and a wall stops the line", () => {
  const maze = makeMaze(5, 11)
  const path = solveMaze(maze)
  let trail: ReadonlyArray<number> = [maze.start]
  for (let index = 1; index < path.length; index++) {
    const step = dragTrail(maze, trail, cellCenter(maze, path[index - 1] ?? 0), cellCenter(maze, path[index] ?? 0))
    assert.equal(step._tag, "Moved")
    trail = step.trail
  }
  assert.ok(isMazeDone(maze, trail))
  const blocked = Array.from({ length: maze.columns * maze.rows }, (_, cell) => cell).find(
    (cell) => cell % maze.columns < maze.columns - 1 && !isOpen(maze, cell, cell + 1)
  )
  assert.ok(blocked !== undefined)
  const bump = dragTrail(maze, [blocked], cellCenter(maze, blocked), cellCenter(maze, blocked + 1))
  assert.equal(bump._tag, "Bumped")
  assert.deepEqual(bump.trail, [blocked])
})

test("going back over the line rubs it out", () => {
  const maze = makeMaze(4, 3)
  const path = solveMaze(maze)
  const trail = path.slice(0, 3)
  const back = dragTrail(maze, trail, cellCenter(maze, path[2] ?? 0), cellCenter(maze, path[1] ?? 0))
  assert.deepEqual(back.trail, path.slice(0, 2))
})

test("the outer wall has a gap at the start and at the exit", () => {
  const maze = makeMaze(2, 4)
  const walls = mazeWalls(maze)
  const startRow = Math.floor(maze.start / maze.columns)
  const exitRow = Math.floor(maze.exit / maze.columns)
  assert.ok(!walls.some((wall) => wall.x1 === 0 && wall.x2 === 0 && wall.y1 <= startRow && wall.y2 >= startRow + 1))
  assert.ok(
    !walls.some(
      (wall) => wall.x1 === maze.columns && wall.x2 === maze.columns && wall.y1 <= exitRow && wall.y2 >= exitRow + 1
    )
  )
  assert.equal(cellAt(maze, { x: 0.01, y: 0.01 }), 0)
})
