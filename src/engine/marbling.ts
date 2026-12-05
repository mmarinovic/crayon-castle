import type { Point } from "./geometry.ts"
import { clamp } from "./geometry.ts"

export type { Point }

export type Polygon = ReadonlyArray<Point>

export interface InkBlot {
  readonly color: string
  readonly points: Polygon
}

export interface TineOptions {
  readonly strength: number
  readonly falloff: number
}

export const MarblingTools = ["drop", "stylus", "rake"] as const
export type MarblingTool = (typeof MarblingTools)[number]

export const circlePolygon = (center: Point, radius: number, vertices: number): Array<Point> =>
  Array.from({ length: vertices }, (_, index) => {
    const angle = (index / vertices) * Math.PI * 2
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius }
  })

export const dropDisplace = (point: Point, center: Point, radius: number): Point => {
  const dx = point.x - center.x
  const dy = point.y - center.y
  const squared = dx * dx + dy * dy
  if (squared < 1e-12) {
    return { x: center.x + radius, y: center.y }
  }
  const scale = Math.sqrt(1 + (radius * radius) / squared)
  return { x: center.x + dx * scale, y: center.y + dy * scale }
}

export const applyDrop = (blots: ReadonlyArray<InkBlot>, center: Point, radius: number): Array<InkBlot> =>
  blots.map((blot) => ({ color: blot.color, points: blot.points.map((point) => dropDisplace(point, center, radius)) }))

export const growRadius = (from: number, to: number): number => Math.sqrt(Math.max(0, to * to - from * from))

export const distanceToSegment = (point: Point, from: Point, to: Point): number => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const share = length < 1e-12 ? 0 : clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / length, 0, 1)
  return Math.hypot(point.x - (from.x + dx * share), point.y - (from.y + dy * share))
}

export const tineDisplace = (point: Point, from: Point, to: Point, options: TineOptions): Point => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) {
    return point
  }
  const distance = distanceToSegment(point, from, to)
  const shift = (options.strength * length * options.falloff) / (distance + options.falloff)
  return { x: point.x + (dx / length) * shift, y: point.y + (dy / length) * shift }
}

export const applyTines = (
  blots: ReadonlyArray<InkBlot>,
  tines: ReadonlyArray<readonly [Point, Point]>,
  options: TineOptions
): Array<InkBlot> =>
  blots.map((blot) => ({
    color: blot.color,
    points: blot.points.map((point) =>
      tines.reduce((moved, [from, to]) => tineDisplace(moved, from, to, options), point)
    )
  }))

export const rakeTines = (from: Point, to: Point, count: number, spacing: number): Array<readonly [Point, Point]> => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) {
    return []
  }
  const normal = { x: -dy / length, y: dx / length }
  return Array.from({ length: count }, (_, index) => {
    const offset = (index - (count - 1) / 2) * spacing
    return [
      { x: from.x + normal.x * offset, y: from.y + normal.y * offset },
      { x: to.x + normal.x * offset, y: to.y + normal.y * offset }
    ] as const
  })
}

export const refine = (polygon: Polygon, maxEdge: number, maxVertices: number): Polygon => {
  if (polygon.length >= maxVertices) {
    return polygon
  }
  const result: Array<Point> = []
  let budget = maxVertices - polygon.length
  polygon.forEach((point, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? point
    result.push(point)
    const length = Math.hypot(next.x - point.x, next.y - point.y)
    const extra = Math.min(budget, Math.ceil(length / maxEdge) - 1)
    for (let step = 1; step <= extra; step++) {
      const share = step / (extra + 1)
      result.push({ x: point.x + (next.x - point.x) * share, y: point.y + (next.y - point.y) * share })
    }
    budget -= Math.max(0, extra)
  })
  return result
}

export const pickColor = (colors: ReadonlyArray<string>, index: number, fallback: string): string =>
  colors.length === 0 ? fallback : (colors[((index % colors.length) + colors.length) % colors.length] ?? fallback)

export const radiusForHold = (start: number, max: number, perSecond: number, seconds: number): number =>
  Math.min(max, start + perSecond * Math.max(0, seconds))
