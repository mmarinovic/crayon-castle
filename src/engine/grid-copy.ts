import { AppConfig } from "../config.ts"
import { GridPictures } from "../constants/grid-copy.ts"
import type { GridPicture } from "../constants/grid-copy.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.gridCopy

export type GridLevel = (typeof Config.levels)[number]

export interface LatticePoint {
  readonly x: number
  readonly y: number
}

export interface GridCell {
  readonly column: number
  readonly row: number
}

export type GridStep = "drawn" | "again" | "wrong"

export const gridLevel = (level: number): GridLevel => levelAt(Config.levels, level)

export const segmentKey = (a: LatticePoint, b: LatticePoint): string => {
  const [first, second] = a.y < b.y || (a.y === b.y && a.x <= b.x) ? [a, b] : [b, a]
  return `${first.x},${first.y}-${second.x},${second.y}`
}

export const segmentEnds = (key: string): readonly [LatticePoint, LatticePoint] => {
  const [from = "", to = ""] = key.split("-")
  const [x1 = 0, y1 = 0] = from.split(",").map(Number)
  const [x2 = 0, y2 = 0] = to.split(",").map(Number)
  return [
    { x: x1, y: y1 },
    { x: x2, y: y2 }
  ]
}

export const isNeighbor = (a: LatticePoint, b: LatticePoint): boolean =>
  (a.x !== b.x || a.y !== b.y) && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1

const unitSteps = (from: readonly [number, number], to: readonly [number, number]): ReadonlyArray<string> => {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const steps = Math.max(Math.abs(dx), Math.abs(dy))
  if (steps === 0 || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy))) {
    return []
  }
  return Array.from({ length: steps }, (_, index) =>
    segmentKey(
      { x: from[0] + (dx / steps) * index, y: from[1] + (dy / steps) * index },
      { x: from[0] + (dx / steps) * (index + 1), y: from[1] + (dy / steps) * (index + 1) }
    )
  )
}

export const targetSegments = (picture: GridPicture): ReadonlyArray<string> => [
  ...new Set(
    picture.paths.flatMap((path) => path.slice(1).flatMap((point, index) => unitSteps(path[index] ?? point, point)))
  )
]

export const cellOf = (key: string, size: number): GridCell => {
  const [a, b] = segmentEnds(key)
  return {
    column: Math.min(size - 1, Math.min(a.x, b.x)),
    row: Math.min(size - 1, Math.min(a.y, b.y))
  }
}

export const currentCell = (
  targets: ReadonlyArray<string>,
  drawn: ReadonlyArray<string>,
  size: number
): GridCell | null =>
  targets.reduce<GridCell | null>((best, key) => {
    if (drawn.includes(key)) {
      return best
    }
    const cell = cellOf(key, size)
    return best === null || cell.row < best.row || (cell.row === best.row && cell.column < best.column) ? cell : best
  }, null)

export const snapPoint = (x: number, y: number, size: number, snap: number): LatticePoint | null => {
  const point = { x: Math.round(x * size), y: Math.round(y * size) }
  const reach = Math.hypot(x * size - point.x, y * size - point.y)
  return point.x < 0 || point.y < 0 || point.x > size || point.y > size || reach > snap ? null : point
}

export const stepBetween = (
  targets: ReadonlyArray<string>,
  drawn: ReadonlyArray<string>,
  from: LatticePoint,
  to: LatticePoint
): GridStep => {
  const key = segmentKey(from, to)
  return drawn.includes(key) ? "again" : targets.includes(key) ? "drawn" : "wrong"
}

export const isGridDone = (targets: ReadonlyArray<string>, drawn: ReadonlyArray<string>): boolean =>
  targets.every((key) => drawn.includes(key))

export const gridPictureFor = (level: number, seed: number, recent: ReadonlyArray<string> = []): GridPicture => {
  const { size } = gridLevel(level)
  const pool = GridPictures.filter((picture) => picture.size === size)
  const fresh = notRecent(
    pool.map((picture) => picture.name),
    recent.filter((name) => pool.some((picture) => picture.name === name)),
    Config.avoidRecent
  )
  const options = pool.filter((picture) => fresh.includes(picture.name))
  return shuffle(options, seededRandom(seed))[0] ?? GridPictures[0] ?? { name: "house", size: 4, paths: [] }
}
