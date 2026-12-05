import { seededRandom } from "./random.ts"
import { heartCurve } from "./geometry.ts"
import type { Point } from "./geometry.ts"

export type { Point }

export const SpinSpeeds = ["stop", "slow", "fast"] as const
export type SpinSpeed = (typeof SpinSpeeds)[number]

export const CardShapes = ["circle", "square", "star", "heart"] as const
export type CardShape = (typeof CardShapes)[number]

export interface StreakPoint {
  readonly x: number
  readonly y: number
  readonly width: number
}

export interface StreakOptions {
  readonly omega: number
  readonly fling: number
  readonly drag: number
  readonly duration: number
  readonly steps: number
  readonly width: number
  readonly limit: number
  readonly push?: Point
}

export const rotate = (point: Point, angle: number): Point => {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos }
}

export const labToCard = (point: Point, cardAngle: number): Point => rotate(point, -cardAngle)

export const cardToLab = (point: Point, cardAngle: number): Point => rotate(point, cardAngle)

export const travelled = (drag: number, time: number): number =>
  drag <= 0 ? time : (1 - Math.exp(-drag * time)) / drag

export const streak = (start: Point, options: StreakOptions): Array<StreakPoint> => {
  const push = options.push ?? { x: 0, y: 0 }
  const velocity = {
    x: -options.omega * start.y * options.fling + push.x,
    y: options.omega * start.x * options.fling + push.y
  }
  const moving = Math.hypot(velocity.x, velocity.y) > 1e-9
  const points: Array<StreakPoint> = [{ x: start.x, y: start.y, width: options.width }]
  if (!moving || options.steps < 1) {
    return points
  }
  for (let step = 1; step <= options.steps; step++) {
    const share = step / options.steps
    const time = options.duration * share
    const distance = travelled(options.drag, time)
    const lab = { x: start.x + velocity.x * distance, y: start.y + velocity.y * distance }
    if (Math.hypot(lab.x, lab.y) > options.limit) {
      break
    }
    const card = rotate(lab, -options.omega * time)
    points.push({ x: card.x, y: card.y, width: options.width * Math.pow(1 - share, 0.6) })
  }
  return points
}

export const omegaFor = (speed: SpinSpeed, slow: number, fast: number): number =>
  speed === "fast" ? fast : speed === "slow" ? slow : 0

export const approach = (current: number, target: number, rate: number, seconds: number): number =>
  target + (current - target) * Math.exp(-rate * seconds)

export const splatPushes = (count: number, strength: number, seed: number): Array<Point> => {
  const random = seededRandom(seed)
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index + random() * 0.6) / count) * Math.PI * 2
    const amount = strength * (0.4 + random() * 0.6)
    return { x: Math.cos(angle) * amount, y: Math.sin(angle) * amount }
  })
}

const starOutline = (radius: number, steps: number): Array<Point> => {
  const tips = 5
  const corners = tips * 2
  const perEdge = Math.max(1, Math.round(steps / corners))
  const corner = (index: number): Point => {
    const angle = (Math.PI / tips) * index - Math.PI / 2
    const reach = index % 2 === 0 ? radius : radius * 0.5
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
  }
  const points: Array<Point> = []
  for (let index = 0; index < corners; index++) {
    const from = corner(index)
    const to = corner(index + 1)
    for (let step = 0; step < perEdge; step++) {
      const share = step / perEdge
      points.push({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share })
    }
  }
  return points
}

const heartOutline = (radius: number, steps: number): Array<Point> =>
  Array.from({ length: steps }, (_, index) => {
    const { x, y } = heartCurve((index / steps) * Math.PI * 2)
    return { x: (x / 18.5) * radius, y: (-(y + 2.5) / 18.5) * radius }
  })

const squareOutline = (radius: number, steps: number): Array<Point> => {
  const half = radius * 0.7
  const round = radius * 0.12
  const quarter = Math.max(2, Math.round(steps / 4))
  const centers: ReadonlyArray<Point> = [
    { x: half - round, y: -(half - round) },
    { x: half - round, y: half - round },
    { x: -(half - round), y: half - round },
    { x: -(half - round), y: -(half - round) }
  ]
  return centers.flatMap((center, corner) =>
    Array.from({ length: quarter }, (_, index) => {
      const angle = -Math.PI / 2 + (corner + index / (quarter - 1)) * (Math.PI / 2)
      return { x: center.x + Math.cos(angle) * round, y: center.y + Math.sin(angle) * round }
    })
  )
}

export const cardOutline = (shape: CardShape, radius: number, steps = 120): Array<Point> => {
  switch (shape) {
    case "circle":
      return Array.from({ length: steps }, (_, index) => {
        const angle = (index / steps) * Math.PI * 2
        return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
      })
    case "square":
      return squareOutline(radius, steps)
    case "star":
      return starOutline(radius, steps)
    case "heart":
      return heartOutline(radius, steps)
  }
}
