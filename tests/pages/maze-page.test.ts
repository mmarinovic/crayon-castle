import assert from "node:assert/strict"
import { test } from "bun:test"
import { Component } from "@effect/ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { Celebrate } from "../../src/commands/celebrate.ts"
import { MarkGameProgress } from "../../src/commands/mark-game-progress.ts"
import { AppConfig } from "../../src/config.ts"
import { cellCenter, isOpen, makeMaze, solveMaze } from "../../src/engine/maze.ts"
import { MazePageNoDeps, WaitBeforeNextRound } from "../../src/features/maze/maze-page.ts"
import { MazeEvents, MazeMessage } from "../../src/features/maze/maze-message.ts"
import { quietPreferences, rolled, runStory } from "../helpers.ts"

const config = AppConfig.maze

const startMaze = (seed: number) =>
  Story.make(MazePageNoDeps, { preferences: quietPreferences }).pipe(
    Effect.map((s) => s.pipe(rolled(seed)).loaded("progress", []))
  )

type Run = Effect.Success<ReturnType<typeof startMaze>>

const mazeOf = (s: Run) => makeMaze(s.model.level ?? 1, s.model.seed)

const walkOut = (s: Run): Run => {
  const maze = mazeOf(s)
  const path = solveMaze(maze)
  s.send(MazeMessage.PressedBoard(cellCenter(maze, maze.start)))
  for (const cell of path.slice(1)) {
    s.send(MazeMessage.MovedPointer(cellCenter(maze, cell)))
  }
  return s
}

test("drawing the way out solves the maze, climbs the levels and finishes the session", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMaze(5)
      const sizes: Array<number> = []
      for (let round = 1; round <= config.roundsPerSession; round++) {
        sizes.push(mazeOf(s).columns * mazeOf(s).rows)
        walkOut(s)
        assert.equal(s.model.solved, true)
        assert.equal(s.model.round, round)
        if (s.model.bumped) {
          s.resolve(MarkGameProgress, Component.noop)
        }
        if (round < config.roundsPerSession) {
          s.resolve(WaitBeforeNextRound, MazeMessage.CompletedWaitBeforeNextRound({ round }))
          assert.equal(s.model.solved, false)
          assert.deepEqual(s.model.trail, [])
        }
      }
      assert.ok((sizes.at(-1) ?? 0) > (sizes[0] ?? 0))
      assert.equal(s.model.finished, true)
      s.resolve(Celebrate, Component.noop)
      s.send(MazeMessage.ClickedAgain())
      assert.equal(s.model.round, 0)
      s.send(MazeMessage.ClickedBack()).emitted(MazeEvents.RequestedBack())
    })
  ))

test("a wall stops the line and counts once per press", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMaze(9)
      s.send(MazeMessage.PickedAge({ band: "5-6" })).resolve(MarkGameProgress, Component.noop)
      const maze = mazeOf(s)
      const cells = maze.columns * maze.rows
      const blocked = [maze.start + 1, maze.start + maze.columns, maze.start - maze.columns].find(
        (cell) => cell >= 0 && cell < cells && !isOpen(maze, maze.start, cell)
      )
      assert.ok(blocked !== undefined)
      s.send(MazeMessage.PressedBoard(cellCenter(maze, maze.start)))
      s.send(MazeMessage.MovedPointer(cellCenter(maze, blocked)))
      assert.equal(s.model.knocked, true)
      assert.deepEqual(s.model.trail, [maze.start])
      s.send(MazeMessage.MovedPointer(cellCenter(maze, maze.start)))
      s.send(MazeMessage.MovedPointer(cellCenter(maze, blocked)))
      assert.equal(s.model.mistakes, 1)
    })
  ))

test("a press away from the start is a gentle oops", () =>
  runStory(
    Effect.gen(function* () {
      const s = yield* startMaze(3)
      const maze = mazeOf(s)
      s.send(MazeMessage.PressedBoard(cellCenter(maze, maze.exit)))
      assert.equal(s.model.missed, true)
      assert.equal(s.model.pressing, false)
      assert.deepEqual(s.model.trail, [])
    })
  ))
