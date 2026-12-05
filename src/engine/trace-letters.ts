import { TraceAlphabets, TraceDigits, TraceGlyphs } from "../constants/trace-letters.ts"
import { pathLength, clamp } from "./geometry.ts"
import type { LanguageCode } from "../domain/language.ts"

export interface TracePoint {
  readonly x: number
  readonly y: number
}

export interface TraceOptions {
  readonly tolerance: number
  readonly lookahead: number
  readonly backtrack: number
  readonly step: number
}

export const toTracePoints = (flat: ReadonlyArray<number>): ReadonlyArray<TracePoint> =>
  Array.from({ length: Math.floor(flat.length / 2) }, (_, index) => ({
    x: flat[index * 2] ?? 0,
    y: flat[index * 2 + 1] ?? 0
  }))

const gap = (a: TracePoint, b: TracePoint): number => Math.hypot(a.x - b.x, a.y - b.y)

interface Segment {
  readonly a: TracePoint
  readonly b: TracePoint
  readonly start: number
  readonly length: number
}

const segmentsOf = (points: ReadonlyArray<TracePoint>): ReadonlyArray<Segment> => {
  const segments: Array<Segment> = []
  let start = 0
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1]
    const b = points[index]
    if (a === undefined || b === undefined) {
      continue
    }
    const length = gap(a, b)
    segments.push({ a, b, start, length })
    start += length
  }
  return segments
}

const lerp = (a: TracePoint, b: TracePoint, t: number): TracePoint => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t
})

export const pointAt = (points: ReadonlyArray<TracePoint>, distance: number): TracePoint => {
  const first = points[0] ?? { x: 0, y: 0 }
  if (distance <= 0) {
    return first
  }
  for (const segment of segmentsOf(points)) {
    if (distance <= segment.start + segment.length) {
      return segment.length === 0 ? segment.a : lerp(segment.a, segment.b, (distance - segment.start) / segment.length)
    }
  }
  return points.at(-1) ?? first
}

export const directionAt = (points: ReadonlyArray<TracePoint>, distance: number): number => {
  const segments = segmentsOf(points).filter((segment) => segment.length > 0)
  const segment = segments.find((candidate) => distance < candidate.start + candidate.length) ?? segments.at(-1)
  return segment === undefined ? 0 : Math.atan2(segment.b.y - segment.a.y, segment.b.x - segment.a.x)
}

export const partialPolyline = (points: ReadonlyArray<TracePoint>, distance: number): ReadonlyArray<TracePoint> => {
  if (distance <= 0) {
    return []
  }
  const kept: Array<TracePoint> = []
  for (const segment of segmentsOf(points)) {
    if (kept.length === 0) {
      kept.push(segment.a)
    }
    if (distance >= segment.start + segment.length) {
      kept.push(segment.b)
      continue
    }
    kept.push(
      segment.length === 0 ? segment.a : lerp(segment.a, segment.b, (distance - segment.start) / segment.length)
    )
    return kept
  }
  return kept
}

export interface Projection {
  readonly along: number
  readonly distance: number
}

export const projectOnPolyline = (
  points: ReadonlyArray<TracePoint>,
  point: TracePoint,
  from = 0,
  to = Number.POSITIVE_INFINITY
): Projection | null => {
  let best: Projection | null = null
  for (const segment of segmentsOf(points)) {
    const low = Math.max(from, segment.start)
    const high = Math.min(to, segment.start + segment.length)
    if (high < low) {
      continue
    }
    const t0 = segment.length === 0 ? 0 : (low - segment.start) / segment.length
    const t1 = segment.length === 0 ? 0 : (high - segment.start) / segment.length
    const dx = segment.b.x - segment.a.x
    const dy = segment.b.y - segment.a.y
    const squared = dx * dx + dy * dy
    const raw = squared === 0 ? 0 : ((point.x - segment.a.x) * dx + (point.y - segment.a.y) * dy) / squared
    const t = clamp(raw, t0, t1)
    const distance = gap(point, lerp(segment.a, segment.b, t))
    if (best === null || distance < best.distance) {
      best = { along: segment.start + t * segment.length, distance }
    }
  }
  return best
}

export const isNearPath = (points: ReadonlyArray<TracePoint>, point: TracePoint, tolerance: number): boolean => {
  const projection = projectOnPolyline(points, point)
  return projection !== null && projection.distance <= tolerance
}

export const advanceProgress = (
  points: ReadonlyArray<TracePoint>,
  progress: number,
  point: TracePoint,
  options: Pick<TraceOptions, "tolerance" | "lookahead" | "backtrack">
): number => {
  const projection = projectOnPolyline(
    points,
    point,
    Math.max(0, progress - options.backtrack),
    progress + options.lookahead
  )
  if (projection === null || projection.distance > options.tolerance) {
    return progress
  }
  return clamp(projection.along, progress, pathLength(points))
}

export const traceMove = (
  points: ReadonlyArray<TracePoint>,
  progress: number,
  from: TracePoint | null,
  to: TracePoint,
  options: TraceOptions
): number => {
  const start = from ?? to
  const steps = Math.max(1, Math.ceil(gap(start, to) / options.step))
  let current = progress
  for (let index = 1; index <= steps; index++) {
    current = advanceProgress(points, current, lerp(start, to, index / steps), options)
  }
  return current
}

export const isStrokeDone = (points: ReadonlyArray<TracePoint>, progress: number, slack: number): boolean =>
  progress >= pathLength(points) - slack

export const insideUnitBox = (points: ReadonlyArray<TracePoint>): boolean =>
  points.every((point) => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)

const GlyphTable: ReadonlyMap<string, ReadonlyArray<ReadonlyArray<number>>> = new Map(Object.entries(TraceGlyphs))

export type TraceLanguage = keyof typeof TraceAlphabets

const isTraceLanguage = (language: string): language is TraceLanguage => Object.hasOwn(TraceAlphabets, language)

export const traceLettersFor = (language: LanguageCode): ReadonlyArray<string> =>
  isTraceLanguage(language) ? TraceAlphabets[language] : TraceAlphabets.en

export const traceSetFor = (language: LanguageCode): ReadonlyArray<string> => [
  ...traceLettersFor(language),
  ...TraceDigits
]

export const glyphStrokes = (glyph: string): ReadonlyArray<ReadonlyArray<TracePoint>> =>
  (GlyphTable.get(glyph) ?? []).map(toTracePoints)

export const nextGlyph = (set: ReadonlyArray<string>, glyph: string): string => {
  const index = set.indexOf(glyph)
  return set[(index + 1) % set.length] ?? glyph
}
