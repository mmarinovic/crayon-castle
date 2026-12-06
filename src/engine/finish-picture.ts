import { AppConfig } from "../config.ts"
import { FinishPictures } from "../constants/finish-picture.ts"
import type { FinishPart, FinishPicture } from "../constants/finish-picture.ts"
import type { HexColor } from "../domain/coloring.ts"
import { distance } from "./geometry.ts"
import type { Point } from "./geometry.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.finishPicture

export type FinishLevel = (typeof Config.levels)[number]

export interface FinishPath {
  readonly points: ReadonlyArray<Point>
  readonly closed: boolean
}

export interface FinishFill {
  readonly points: ReadonlyArray<Point>
  readonly fill: HexColor
}

export const finishLevel = (level: number): FinishLevel => levelAt(Config.levels, level)

const toPoints = (flat: ReadonlyArray<number>): ReadonlyArray<Point> =>
  Array.from({ length: Math.floor(flat.length / 2) }, (_, index) => ({
    x: flat[index * 2] ?? 0,
    y: flat[index * 2 + 1] ?? 0
  }))

const chaikin = (points: ReadonlyArray<Point>, closed: boolean): ReadonlyArray<Point> => {
  const out: Array<Point> = closed ? [] : [points[0] ?? { x: 0, y: 0 }]
  const count = closed ? points.length : points.length - 1
  for (let index = 0; index < count; index++) {
    const from = points[index] ?? { x: 0, y: 0 }
    const to = points[(index + 1) % points.length] ?? from
    out.push(
      { x: from.x * 0.75 + to.x * 0.25, y: from.y * 0.75 + to.y * 0.25 },
      { x: from.x * 0.25 + to.x * 0.75, y: from.y * 0.25 + to.y * 0.75 }
    )
  }
  if (!closed) {
    out.push(points.at(-1) ?? { x: 0, y: 0 })
  }
  return out
}

export const smoothPath = (points: ReadonlyArray<Point>, closed: boolean, rounds = 2): ReadonlyArray<Point> =>
  Array.from({ length: rounds }).reduce<ReadonlyArray<Point>>((current) => chaikin(current, closed), points)

const mirror = (point: Point): Point => ({ x: 1 - point.x, y: point.y })

const halfOf = (part: FinishPart): ReadonlyArray<Point> => {
  const points = toPoints(part.half)
  return part.round ? smoothPath(points, part.kind === "shape") : points
}

export const givenPaths = (picture: FinishPicture): ReadonlyArray<FinishPath> =>
  picture.parts.map((part) => ({ points: halfOf(part), closed: part.kind === "shape" }))

export const missingPaths = (picture: FinishPicture): ReadonlyArray<FinishPath> =>
  picture.parts.map((part) => ({ points: halfOf(part).map(mirror), closed: part.kind === "shape" }))

export const fillShapes = (picture: FinishPicture): ReadonlyArray<FinishFill> =>
  picture.parts.flatMap((part): ReadonlyArray<FinishFill> => {
    if (part.fill === null) {
      return []
    }
    const half = halfOf(part)
    return part.kind === "joined"
      ? [{ points: [...half, ...[...half].reverse().map(mirror)], fill: part.fill }]
      : part.kind === "shape"
        ? [
            { points: half, fill: part.fill },
            { points: half.map(mirror), fill: part.fill }
          ]
        : []
  })

const closedPoints = (path: FinishPath): ReadonlyArray<Point> =>
  path.closed && path.points[0] !== undefined ? [...path.points, path.points[0]] : path.points

export const samplePath = (points: ReadonlyArray<Point>, spacing: number): ReadonlyArray<Point> => {
  const first = points[0]
  if (first === undefined) {
    return []
  }
  const out: Array<Point> = [first]
  let carried = 0
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1] ?? first
    const to = points[index] ?? from
    const length = distance(from, to)
    let along = spacing - carried
    while (along <= length) {
      const t = along / length
      out.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
      along += spacing
    }
    carried = length - (along - spacing)
  }
  const last = points.at(-1) ?? first
  if (distance(out.at(-1) ?? first, last) > spacing / 3) {
    out.push(last)
  }
  return out
}

export const targetSamples = (picture: FinishPicture): ReadonlyArray<Point> =>
  missingPaths(picture).flatMap((path) => samplePath(closedPoints(path), Config.sampleSpacing))

export const anchorMarks = (picture: FinishPicture): ReadonlyArray<Point> =>
  missingPaths(picture).flatMap((path) => {
    const samples = samplePath(closedPoints(path), Config.sampleSpacing)
    return samples.filter((_, index) => index % Config.anchorEvery === 0 || index === samples.length - 1)
  })

export const pictureFor = (level: number, seed: number, recent: ReadonlyArray<string> = []): FinishPicture => {
  const spec = finishLevel(level)
  const pool = FinishPictures.filter((picture) => picture.pool === spec.pool)
  const fresh = notRecent(
    pool.map((picture) => picture.id),
    recent.filter((id) => pool.some((picture) => picture.id === id)),
    Config.avoidRecent
  )
  const options = pool.filter((picture) => fresh.includes(picture.id))
  return shuffle(options, seededRandom(seed))[0] ?? FinishPictures[0] ?? { id: "heart", pool: "simple", parts: [] }
}

export const coverWith = (
  samples: ReadonlyArray<Point>,
  covered: ReadonlyArray<boolean>,
  points: ReadonlyArray<Point>,
  tolerance: number
): ReadonlyArray<boolean> =>
  samples.map(
    (sample, index) => covered[index] === true || points.some((point) => distance(point, sample) <= tolerance)
  )

export const coverageOf = (covered: ReadonlyArray<boolean>): number =>
  covered.length === 0 ? 0 : covered.filter(Boolean).length / covered.length

export const strayShare = (samples: ReadonlyArray<Point>, points: ReadonlyArray<Point>, reach: number): number =>
  points.length === 0
    ? 0
    : points.filter((point) => samples.every((sample) => distance(point, sample) > reach)).length / points.length

export const isPictureDone = (covered: ReadonlyArray<boolean>): boolean => coverageOf(covered) >= Config.coverage

export const extendStroke = (stroke: ReadonlyArray<Point>, point: Point): ReadonlyArray<Point> => {
  const last = stroke.at(-1)
  if (last === undefined) {
    return [point]
  }
  const gap = distance(last, point)
  if (gap < Config.inkSpacing) {
    return stroke
  }
  const steps = Math.ceil(gap / Config.inkSpacing)
  return [
    ...stroke,
    ...Array.from({ length: steps }, (_, index) => {
      const t = (index + 1) / steps
      return { x: last.x + (point.x - last.x) * t, y: last.y + (point.y - last.y) * t }
    })
  ]
}
