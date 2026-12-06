import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { nextSeed } from "../src/engine/random.ts"
import { GridPictureNames, GridPictures } from "../src/constants/grid-copy.ts"
import {
  cellOf,
  currentCell,
  gridPictureFor,
  isGridDone,
  isNeighbor,
  segmentEnds,
  segmentKey,
  snapPoint,
  stepBetween,
  targetSegments
} from "../src/engine/grid-copy.ts"

const config = AppConfig.gridCopy

test("every picture is made of whole unit steps inside its grid", () => {
  assert.deepEqual(
    GridPictures.map((picture) => picture.name),
    [...GridPictureNames]
  )
  for (const picture of GridPictures) {
    const steps = picture.paths.reduce(
      (total, path) =>
        total +
        path
          .slice(1)
          .reduce(
            (sum, point, index) =>
              sum +
              Math.max(Math.abs(point[0] - (path[index]?.[0] ?? 0)), Math.abs(point[1] - (path[index]?.[1] ?? 0))),
            0
          ),
      0
    )
    const targets = targetSegments(picture)
    assert.ok(targets.length > 0 && targets.length <= steps, picture.name)
    for (const key of targets) {
      const [a, b] = segmentEnds(key)
      assert.ok(isNeighbor(a, b), `${picture.name} ${key}`)
      for (const point of [a, b]) {
        assert.ok(point.x >= 0 && point.y >= 0 && point.x <= picture.size && point.y <= picture.size, picture.name)
      }
    }
    const lines = picture.paths.reduce((total, path) => total + path.length - 1, 0)
    assert.ok(targets.length >= lines, `${picture.name} has a step that is not straight or diagonal`)
  }
  for (const size of new Set(config.levels.map((level) => level.size))) {
    assert.ok(GridPictures.filter((picture) => picture.size === size).length >= 3, String(size))
  }
})

test("a segment has one key whichever way it is drawn", () => {
  assert.equal(segmentKey({ x: 2, y: 1 }, { x: 1, y: 2 }), segmentKey({ x: 1, y: 2 }, { x: 2, y: 1 }))
  assert.deepEqual(segmentEnds(segmentKey({ x: 3, y: 0 }, { x: 2, y: 0 })), [
    { x: 2, y: 0 },
    { x: 3, y: 0 }
  ])
  assert.ok(!isNeighbor({ x: 1, y: 1 }, { x: 1, y: 1 }))
  assert.ok(!isNeighbor({ x: 1, y: 1 }, { x: 3, y: 1 }))
})

test("the pointer snaps to a grid corner only when close to it", () => {
  assert.deepEqual(snapPoint(0.26, 0.49, 4, config.snap), { x: 1, y: 2 })
  assert.equal(snapPoint(0.375, 0.375, 4, config.snap), null)
  assert.equal(snapPoint(1.2, 0.5, 4, config.snap), null)
})

test("a step is drawn, drawn again or wrong", () => {
  const targets = [segmentKey({ x: 0, y: 0 }, { x: 1, y: 0 })]
  assert.equal(stepBetween(targets, [], { x: 1, y: 0 }, { x: 0, y: 0 }), "drawn")
  assert.equal(stepBetween(targets, targets, { x: 0, y: 0 }, { x: 1, y: 0 }), "again")
  assert.equal(stepBetween(targets, [], { x: 0, y: 0 }, { x: 0, y: 1 }), "wrong")
})

test("the guided cell moves along the rows as the picture fills in", () => {
  const picture = GridPictures[0]!
  const targets = targetSegments(picture)
  const drawn: Array<string> = []
  let last = { column: -1, row: -1 }
  while (!isGridDone(targets, drawn)) {
    const cell = currentCell(targets, drawn, picture.size)
    assert.ok(cell !== null)
    assert.ok(cell.row > last.row || (cell.row === last.row && cell.column >= last.column))
    last = cell
    drawn.push(
      ...targets.filter(
        (key) =>
          !drawn.includes(key) &&
          cellOf(key, picture.size).row === cell.row &&
          cellOf(key, picture.size).column === cell.column
      )
    )
  }
  assert.equal(currentCell(targets, drawn, picture.size), null)
})

test("pictures fit the level's grid and don't repeat back to back", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    for (const seed of [1, 2, 3]) {
      const picture = gridPictureFor(level, seed, ["house"])
      assert.equal(picture.size, config.levels[level - 1]?.size)
      assert.notEqual(picture.name, "house")
    }
  }
})

test("a picture does not come back until the others of its size have been played", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    const size = config.levels[level - 1]?.size
    const pool = GridPictures.filter((picture) => picture.size === size).length
    for (const seed of [1, 7, 42, 99]) {
      const recent: Array<string> = []
      let current = seed
      for (let round = 0; round < 8; round++) {
        const picture = gridPictureFor(level, current, recent)
        const window = Math.min(config.avoidRecent, pool - 1)
        assert.equal(recent.slice(-window).includes(picture.name), false)
        recent.push(picture.name)
        current = nextSeed(current)
      }
    }
  }
})
