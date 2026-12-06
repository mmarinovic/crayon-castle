import type { Point } from "./geometry.ts"
import { distance } from "./geometry.ts"

export const MirrorAxes = ["sides", "updown", "four"] as const
export type MirrorAxis = (typeof MirrorAxes)[number]

export const SliceCounts = [4, 6, 8] as const
export type SliceCount = (typeof SliceCounts)[number]

export interface Transform {
  readonly a: number
  readonly b: number
  readonly c: number
  readonly d: number
}

const Identity: Transform = { a: 1, b: 0, c: 0, d: 1 }
const FlipX: Transform = { a: -1, b: 0, c: 0, d: 1 }
const FlipY: Transform = { a: 1, b: 0, c: 0, d: -1 }
const Turn: Transform = { a: -1, b: 0, c: 0, d: -1 }

const rotation = (angle: number): Transform => {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { a: cos, b: -sin, c: sin, d: cos }
}

const compose = (outer: Transform, inner: Transform): Transform => ({
  a: outer.a * inner.a + outer.b * inner.c,
  b: outer.a * inner.b + outer.b * inner.d,
  c: outer.c * inner.a + outer.d * inner.c,
  d: outer.c * inner.b + outer.d * inner.d
})

export const freeTransforms: ReadonlyArray<Transform> = [Identity]

export const mirrorTransforms = (axis: MirrorAxis): ReadonlyArray<Transform> =>
  axis === "sides" ? [Identity, FlipX] : axis === "updown" ? [Identity, FlipY] : [Identity, FlipX, FlipY, Turn]

export const kaleidoscopeTransforms = (slices: number): ReadonlyArray<Transform> =>
  Array.from({ length: slices }, (_, index) => {
    const turn = rotation((2 * Math.PI * index) / slices)
    return [turn, compose(turn, FlipY)]
  }).flat()

const applyTransform = (point: Point, center: Point, transform: Transform): Point => {
  const dx = point.x - center.x
  const dy = point.y - center.y
  return {
    x: center.x + transform.a * dx + transform.b * dy,
    y: center.y + transform.c * dx + transform.d * dy
  }
}

export const symmetricPoints = (point: Point, center: Point, transforms: ReadonlyArray<Transform>): Array<Point> =>
  transforms.map((transform) => applyTransform(point, center, transform))

export const mirrorLines = (axis: MirrorAxis): ReadonlyArray<"vertical" | "horizontal"> =>
  axis === "sides" ? ["vertical"] : axis === "updown" ? ["horizontal"] : ["vertical", "horizontal"]

export const sliceAngles = (slices: number): Array<number> =>
  Array.from({ length: slices }, (_, index) => (2 * Math.PI * index) / slices)

export const rainbowHue = (travelled: number, period: number, start = 0): number =>
  (((start + (travelled / period) * 360) % 360) + 360) % 360

export const pointsAlong = (from: Point, to: Point, spacing: number): Array<Point> => {
  const steps = Math.max(1, Math.ceil(distance(from, to) / Math.max(spacing, 1e-6)))
  return Array.from({ length: steps }, (_, index) => {
    const t = (index + 1) / steps
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  })
}

export interface ScratchGrid {
  readonly columns: number
  readonly rows: number
  readonly cells: Uint8Array
}

export const scratchGrid = (columns: number, rows: number = columns): ScratchGrid => ({
  columns,
  rows,
  cells: new Uint8Array(columns * rows)
})

export const scratchAt = (
  grid: ScratchGrid,
  point: Point,
  radius: number,
  width: number,
  height: number = width
): number => {
  const cellWidth = width / grid.columns
  const cellHeight = height / grid.rows
  const fromColumn = Math.max(0, Math.floor((point.x - radius) / cellWidth))
  const toColumn = Math.min(grid.columns - 1, Math.floor((point.x + radius) / cellWidth))
  const fromRow = Math.max(0, Math.floor((point.y - radius) / cellHeight))
  const toRow = Math.min(grid.rows - 1, Math.floor((point.y + radius) / cellHeight))
  let marked = 0
  for (let row = fromRow; row <= toRow; row++) {
    for (let column = fromColumn; column <= toColumn; column++) {
      const index = row * grid.columns + column
      if (grid.cells[index] === 1) {
        continue
      }
      const centerX = (column + 0.5) * cellWidth
      const centerY = (row + 0.5) * cellHeight
      if (Math.hypot(centerX - point.x, centerY - point.y) <= radius) {
        grid.cells[index] = 1
        marked++
      }
    }
  }
  return marked
}

export const scratchAlong = (
  grid: ScratchGrid,
  from: Point,
  to: Point,
  radius: number,
  width: number,
  height: number = width
): number =>
  pointsAlong(from, to, radius / 2).reduce((total, point) => total + scratchAt(grid, point, radius, width, height), 0)

export const coverageOf = (grid: ScratchGrid): number => {
  let scratched = 0
  for (const cell of grid.cells) {
    scratched += cell
  }
  return grid.cells.length === 0 ? 0 : scratched / grid.cells.length
}
