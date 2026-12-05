import type { Point } from "./geometry.ts"
import { distance, clamp } from "./geometry.ts"

export interface Sample extends Point {
  readonly angle: number
  readonly distance: number
}

export interface Curve {
  readonly from: Point
  readonly control: Point
  readonly to: Point
}

export interface Walk {
  readonly travelled: number
  readonly next: number
}

export const BrushIds = [
  "crayon",
  "marker",
  "watercolor",
  "glitter",
  "neon",
  "rainbow",
  "spray",
  "chalk",
  "ribbon",
  "fireworks",
  "eraser"
] as const
export type BrushId = (typeof BrushIds)[number]

export const PaperIds = ["white", "black", "kraft", "dotted"] as const
export type PaperId = (typeof PaperIds)[number]

const StampShapes = ["star", "heart", "dot"] as const
type StampShape = (typeof StampShapes)[number]

const SpeckShapes = ["dot", "diamond", "star"] as const
type SpeckShape = (typeof SpeckShapes)[number]

const midpoint = (from: Point, to: Point): Point => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })

const quadraticAt = (curve: Curve, t: number): Point => {
  const u = 1 - t
  return {
    x: u * u * curve.from.x + 2 * u * t * curve.control.x + t * t * curve.to.x,
    y: u * u * curve.from.y + 2 * u * t * curve.control.y + t * t * curve.to.y
  }
}

export const straightCurve = (from: Point, to: Point): Curve => ({ from, control: midpoint(from, to), to })

export const openingCurve = (first: Point, second: Point): Curve => straightCurve(first, midpoint(first, second))

export const middleCurve = (before: Point, corner: Point, after: Point): Curve => ({
  from: midpoint(before, corner),
  control: corner,
  to: midpoint(corner, after)
})

export const closingCurve = (before: Point, last: Point): Curve => straightCurve(midpoint(before, last), last)

export const curvesThrough = (points: ReadonlyArray<Point>): Array<Curve> => {
  const [first, second] = points
  if (first === undefined) {
    return []
  }
  if (second === undefined) {
    return [straightCurve(first, first)]
  }
  const curves = [openingCurve(first, second)]
  for (let index = 1; index < points.length - 1; index++) {
    const before = points[index - 1]
    const corner = points[index]
    const after = points[index + 1]
    if (before && corner && after) {
      curves.push(middleCurve(before, corner, after))
    }
  }
  const before = points.at(-2)
  const last = points.at(-1)
  if (before && last) {
    curves.push(closingCurve(before, last))
  }
  return curves
}

export const startWalk = (): Walk => ({ travelled: 0, next: 0 })

export interface WalkResult {
  readonly samples: Array<Sample>
  readonly walk: Walk
}

export const walkCurve = (walk: Walk, curve: Curve, spacing: number): WalkResult => {
  const step = Math.max(spacing, 1e-3)
  const span = distance(curve.from, curve.control) + distance(curve.control, curve.to)
  const pieces = Math.max(1, Math.ceil(span / Math.max(step / 2, 0.5)))
  const samples: Array<Sample> = []
  let travelled = walk.travelled
  let next = walk.next
  let previous = curve.from
  if (span === 0 && next <= travelled) {
    samples.push({ ...curve.from, angle: 0, distance: travelled })
    return { samples, walk: { travelled, next: travelled + step } }
  }
  for (let piece = 1; piece <= pieces; piece++) {
    const point = quadraticAt(curve, piece / pieces)
    const length = distance(previous, point)
    const angle = Math.atan2(point.y - previous.y, point.x - previous.x)
    while (length > 0 && next <= travelled + length) {
      const t = (next - travelled) / length
      samples.push({
        x: previous.x + (point.x - previous.x) * t,
        y: previous.y + (point.y - previous.y) * t,
        angle,
        distance: next
      })
      next += step
    }
    travelled += length
    previous = point
  }
  return { samples, walk: { travelled, next } }
}

export const hueAlong = (travelled: number, period: number, start = 0): number =>
  (((start + (travelled / Math.max(period, 1e-6)) * 360) % 360) + 360) % 360

export const discPoint = (random: () => number, center: Point, radius: number): Point => {
  const angle = random() * Math.PI * 2
  const reach = Math.sqrt(random()) * radius
  return { x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach }
}

export interface SprayDot extends Point {
  readonly radius: number
  readonly alpha: number
}

export const sprayDots = (
  random: () => number,
  center: Point,
  reach: number,
  count: number,
  dotSize: number
): Array<SprayDot> =>
  Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2
    const spread = (random() + random() + random()) / 3
    const distanceOut = Math.abs(spread - 0.5) * 2 * reach
    return {
      x: center.x + Math.cos(angle) * distanceOut,
      y: center.y + Math.sin(angle) * distanceOut,
      radius: dotSize * (0.45 + random() * 0.75),
      alpha: 0.55 + random() * 0.45
    }
  })

export interface Speck extends Point {
  readonly size: number
  readonly rotation: number
  readonly shape: SpeckShape
  readonly tone: number
}

export const glitterSpecks = (random: () => number, center: Point, radius: number, count: number): Array<Speck> =>
  Array.from({ length: count }, () => {
    const at = discPoint(random, center, radius)
    const roll = random()
    const shape: SpeckShape = roll < 0.55 ? "dot" : roll < 0.85 ? "diamond" : "star"
    return {
      ...at,
      size: radius * (shape === "star" ? 0.32 + random() * 0.22 : 0.1 + random() * 0.16),
      rotation: random() * Math.PI,
      shape,
      tone: random() * 2 - 1
    }
  })

export interface Stamp extends Point {
  readonly shape: StampShape
  readonly size: number
  readonly rotation: number
  readonly tint: number
}

export const ribbonStamp = (index: number, sample: Sample, size: number, shapes = StampShapes): Stamp => {
  const shape = shapes[((index % shapes.length) + shapes.length) % shapes.length] ?? "dot"
  const wave = Math.sin(index * 1.3)
  const big = index % 2 === 0
  return {
    x: sample.x + Math.cos(sample.angle + Math.PI / 2) * wave * size * 0.18,
    y: sample.y + Math.sin(sample.angle + Math.PI / 2) * wave * size * 0.18,
    shape,
    size: size * (big ? 0.62 : 0.46) * (shape === "dot" ? 0.8 : 1),
    rotation: shape === "heart" ? wave * 0.35 : sample.angle + index * 0.6,
    tint: big ? 0 : 0.35
  }
}

export interface Spark {
  readonly angle: number
  readonly reach: number
  readonly hueShift: number
  readonly dot: number
}

export const fireworkBurst = (random: () => number, count: number, radius: number): Array<Spark> =>
  Array.from({ length: count }, (_, index) => ({
    angle: ((index + random() * 0.5) / count) * Math.PI * 2,
    reach: radius * (0.7 + random() * 0.3),
    hueShift: random() * 70 - 35,
    dot: 0.6 + random() * 0.6
  }))

export const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3

export const sparkAt = (center: Point, spark: Spark, progress: number): Point => {
  const reach = spark.reach * easeOut(progress)
  return {
    x: center.x + Math.cos(spark.angle) * reach,
    y: center.y + Math.sin(spark.angle) * reach + progress ** 2 * spark.reach * 0.12
  }
}

export const sparkTrail = (center: Point, spark: Spark, progress: number, beads: number): Array<Point> =>
  Array.from({ length: beads }, (_, index) => sparkAt(center, spark, progress * ((index + 1) / beads)))

export const grainMask = (
  random: () => number,
  width: number,
  height: number,
  coverage: number,
  streak = 0
): Uint8Array => {
  const mask = new Uint8Array(width * height)
  for (let row = 0; row < height; row++) {
    const rowBias = streak * (random() - 0.5)
    for (let column = 0; column < width; column++) {
      mask[row * width + column] = random() < coverage + rowBias ? 1 : 0
    }
  }
  return mask
}

export interface Resolution {
  readonly width: number
  readonly height: number
  readonly scale: number
}

export const canvasResolution = (
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  maxSide: number
): Resolution => {
  const width = Math.max(1, cssWidth)
  const height = Math.max(1, cssHeight)
  const wanted = Math.max(1, pixelRatio)
  const scale = Math.min(wanted, maxSide / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale), scale }
}

export const stageResolution = (
  cssWidth: number,
  cssHeight: number,
  pixelRatio: number,
  minSide: number,
  maxSide: number
): Resolution => {
  const width = Math.max(1, cssWidth)
  const height = Math.max(1, cssHeight)
  const longest = Math.max(width, height)
  const scale = clamp(minSide / longest, pixelRatio, maxSide / longest)
  return { width: Math.round(width * scale), height: Math.round(height * scale), scale }
}

export const fitAspect = (width: number, height: number, minAspect: number, maxAspect: number): number => {
  const aspect = width / Math.max(height, 1)
  return clamp(aspect, minAspect, maxAspect)
}

export const spacingFor = (brush: BrushId, width: number): number => {
  const share: Record<BrushId, number> = {
    crayon: 0.12,
    marker: 0.25,
    watercolor: 0.25,
    glitter: 0.22,
    neon: 0.25,
    rainbow: 0.12,
    spray: 0.2,
    chalk: 0.1,
    ribbon: 1.15,
    fireworks: 3.2,
    eraser: 0.15
  }
  return Math.max(0.5, width * share[brush])
}

export const isLiveBrush = (brush: BrushId): boolean => brush === "marker" || brush === "watercolor" || brush === "neon"

export const previewPath = (width: number, height: number, steps: number): Array<Point> =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps
    return {
      x: width * (0.14 + t * 0.72),
      y: height * (0.5 + Math.sin(t * Math.PI * 2) * 0.24)
    }
  })
