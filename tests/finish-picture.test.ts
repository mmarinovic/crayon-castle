import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { nextSeed } from "../src/engine/random.ts"
import { FinishPictureIds, FinishPictures } from "../src/constants/finish-picture.ts"
import {
  anchorMarks,
  coverWith,
  coverageOf,
  extendStroke,
  fillShapes,
  givenPaths,
  isPictureDone,
  missingPaths,
  pictureFor,
  samplePath,
  smoothPath,
  strayShare,
  targetSamples
} from "../src/engine/finish-picture.ts"

const config = AppConfig.finishPicture

test("every picture has its given half on the left and joined parts touching the middle", () => {
  assert.deepEqual(
    FinishPictures.map((picture) => picture.id),
    [...FinishPictureIds]
  )
  for (const picture of FinishPictures) {
    for (const path of givenPaths(picture)) {
      assert.ok(
        path.points.every((point) => point.x <= 0.5 + 1e-9 && point.y >= 0 && point.y <= 1),
        picture.id
      )
    }
    picture.parts
      .filter((part) => part.kind === "joined")
      .forEach((part) => {
        assert.equal(part.half[0], 0.5, picture.id)
        assert.equal(part.half.at(-2), 0.5, picture.id)
      })
  }
  for (const pool of ["simple", "detailed"] as const) {
    assert.ok(FinishPictures.filter((picture) => picture.pool === pool).length >= 3, pool)
  }
})

test("the missing half mirrors the given half", () => {
  for (const picture of FinishPictures) {
    const given = givenPaths(picture)
    missingPaths(picture).forEach((path, index) =>
      path.points.forEach((point, at) => {
        const twin = given[index]?.points[at]
        assert.ok(twin !== undefined)
        assert.ok(Math.abs(point.x - (1 - twin.x)) < 1e-9 && point.y === twin.y)
      })
    )
  }
})

test("smoothing keeps the ends of an open path", () => {
  const path = [
    { x: 0.5, y: 0.1 },
    { x: 0.2, y: 0.5 },
    { x: 0.5, y: 0.9 }
  ]
  const smooth = smoothPath(path, false)
  assert.deepEqual(smooth[0], path[0])
  assert.deepEqual(smooth.at(-1), path[2])
  assert.ok(smooth.length > path.length)
})

test("samples are evenly spaced along a path", () => {
  const samples = samplePath(
    [
      { x: 0, y: 0 },
      { x: 0.1, y: 0 }
    ],
    0.02
  )
  assert.equal(samples.length, 6)
  assert.ok(Math.abs((samples[1]?.x ?? 0) - 0.02) < 1e-9)
})

test("tracing the missing half finishes the picture, scribbling elsewhere does not", () => {
  for (const picture of FinishPictures) {
    const samples = targetSamples(picture)
    const strokes = missingPaths(picture).map((path) =>
      samplePath(path.closed ? [...path.points, path.points[0] ?? { x: 0, y: 0 }] : path.points, 0.01)
    )
    const covered = strokes.reduce<ReadonlyArray<boolean>>(
      (current, stroke) => coverWith(samples, current, stroke, config.levels[0].tolerance),
      []
    )
    assert.ok(isPictureDone(covered), picture.id)
    strokes.forEach((stroke) => assert.ok(strayShare(samples, stroke, 0.05) < 0.05, picture.id))
    const left = givenPaths(picture).flatMap((path) => path.points)
    assert.ok(!isPictureDone(coverWith(samples, [], left, config.levels[0].tolerance)), picture.id)
  }
})

test("coverage counts the share of the missing half drawn", () => {
  assert.equal(coverageOf([]), 0)
  assert.equal(coverageOf([true, false, true, true]), 0.75)
})

test("strokes gain evenly spaced points", () => {
  const stroke = extendStroke([{ x: 0, y: 0 }], { x: 0.05, y: 0 })
  assert.ok(stroke.length >= 6)
  assert.equal(extendStroke(stroke, { x: 0.0501, y: 0 }).length, stroke.length)
})

test("each picture fills both halves, and lines get no fill", () => {
  for (const picture of FinishPictures) {
    const fills = fillShapes(picture)
    const expected = picture.parts.reduce(
      (total, part) => total + (part.fill === null ? 0 : part.kind === "shape" ? 2 : 1),
      0
    )
    assert.equal(fills.length, expected, picture.id)
    assert.ok(anchorMarks(picture).length > 0)
  }
})

test("pictures come from the level's pool and don't repeat back to back", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    for (const seed of [1, 2, 3, 4]) {
      const picture = pictureFor(level, seed, ["heart"])
      assert.equal(picture.pool, config.levels[level - 1]?.pool)
      assert.notEqual(picture.id, "heart")
    }
  }
})

test("a picture does not come back until the others in its pool have been played", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    const pool = FinishPictures.filter((picture) => picture.pool === config.levels[level - 1]?.pool).length
    for (const seed of [1, 7, 42, 99]) {
      const recent: Array<string> = []
      let current = seed
      for (let round = 0; round < 8; round++) {
        const picture = pictureFor(level, current, recent)
        assert.equal(recent.slice(-Math.min(config.avoidRecent, pool - 1)).includes(picture.id), false)
        recent.push(picture.id)
        current = nextSeed(current)
      }
    }
  }
})
