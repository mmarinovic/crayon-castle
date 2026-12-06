import type { Point, Polygon } from "./geometry.ts"
import { clamp, heartPolygon, starPolygon } from "./geometry.ts"
import type { Random } from "./random.ts"

export const StampShapes = ["leaf", "apple", "lemon", "star", "heart", "circle"] as const
export type StampShape = (typeof StampShapes)[number]

export interface StampLine {
  readonly points: ReadonlyArray<Point>
  readonly width: number
}

export interface InkRules {
  readonly inkStep: number
  readonly minInk: number
}

const Steps = 72

const around = (radius: (angle: number) => number, steps = Steps): Polygon =>
  Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2
    const r = radius(angle)
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }
  })

const ring = (r: number, steps = 40): Array<Point> => [...around(() => r, steps), { x: r, y: 0 }]

const angleGap = (a: number, b: number): number => {
  const d = Math.abs(a - b) % (Math.PI * 2)
  return d > Math.PI ? Math.PI * 2 - d : d
}

export const stampOutline = (shape: StampShape): Polygon => {
  switch (shape) {
    case "leaf":
      return Array.from({ length: Steps }, (_, index) => {
        const t = (index / Steps) * Math.PI * 2
        const side = Math.sin(t)
        return { x: 0.6 * Math.sign(side) * side * side * (1 - 0.12 * Math.cos(t)), y: -Math.cos(t) }
      })
    case "apple":
      return around((angle) => {
        const top = angleGap(angle, -Math.PI / 2)
        const bottom = angleGap(angle, Math.PI / 2)
        return 0.95 - 0.2 * Math.exp(-(top * top) / 0.06) - 0.06 * Math.exp(-(bottom * bottom) / 0.05)
      })
    case "lemon":
      return around(() => 0.92)
    case "star":
      return starPolygon({ x: 0, y: 0 }, 1, 0.5)
    case "heart":
      return heartPolygon({ x: 0, y: 0.04 }, 0.95, Steps)
    case "circle":
      return around(() => 0.86)
  }
}

const teardrop = (cx: number, cy: number, size: number): Array<Point> =>
  Array.from({ length: 13 }, (_, index) => {
    const t = (index / 12) * Math.PI * 2
    return { x: cx + Math.sin(t) * size * 0.55 * Math.sin(t / 2), y: cy - Math.cos(t) * size }
  })

export const stampLines = (shape: StampShape): ReadonlyArray<StampLine> => {
  switch (shape) {
    case "leaf":
      return [
        {
          points: [
            { x: 0, y: -0.82 },
            { x: 0.02, y: 0.1 },
            { x: 0, y: 0.92 }
          ],
          width: 0.05
        },
        ...[-0.45, -0.15, 0.15, 0.45].flatMap((y) => [
          {
            points: [
              { x: 0.01, y },
              { x: 0.34, y: y - 0.22 }
            ],
            width: 0.035
          },
          {
            points: [
              { x: -0.01, y },
              { x: -0.34, y: y - 0.22 }
            ],
            width: 0.035
          }
        ])
      ]
    case "apple":
      return [
        {
          points: Array.from({ length: 25 }, (_, index) => {
            const t = (index / 24) * Math.PI * 2
            return { x: Math.sin(t) * 0.26, y: 0.08 - Math.cos(t) * 0.42 }
          }),
          width: 0.04
        },
        { points: teardrop(-0.1, 0.02, 0.13), width: 0.05 },
        { points: teardrop(0.1, 0.02, 0.13), width: 0.05 },
        {
          points: [
            { x: 0, y: -0.36 },
            { x: 0.02, y: -0.74 }
          ],
          width: 0.05
        }
      ]
    case "lemon":
      return [
        { points: ring(0.78), width: 0.05 },
        ...Array.from({ length: 8 }, (_, index) => {
          const angle = (index / 8) * Math.PI * 2
          return {
            points: [
              { x: Math.cos(angle) * 0.12, y: Math.sin(angle) * 0.12 },
              { x: Math.cos(angle) * 0.74, y: Math.sin(angle) * 0.74 }
            ],
            width: 0.045
          }
        })
      ]
    case "star":
    case "heart":
    case "circle":
      return []
  }
}

export const roughen = (polygon: Polygon, random: Random, amount: number): Polygon => {
  const count = polygon.length
  const raw = Array.from({ length: count }, () => (random() - 0.5) * 2)
  const smooth = raw.map(
    (_, index) =>
      ((raw[(index - 1 + count) % count] ?? 0) + (raw[index] ?? 0) * 2 + (raw[(index + 1) % count] ?? 0)) / 4
  )
  return polygon.map((point, index) => {
    const scale = 1 + (smooth[index] ?? 0) * amount
    return { x: point.x * scale, y: point.y * scale }
  })
}

export const inkAfterStamp = (load: number, rules: InkRules): number => Math.max(rules.minInk, load - rules.inkStep)

export const grainSpots = (
  random: Random,
  load: number,
  count: number
): Array<{ readonly x: number; readonly y: number; readonly r: number; readonly a: number }> => {
  const dry = clamp(1 - load, 0, 1)
  return Array.from({ length: Math.round(count * (0.35 + dry * 1.4)) }, () => {
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random()) * 1.05
    return {
      x: Math.cos(angle) * reach,
      y: Math.sin(angle) * reach,
      r: 0.008 + random() * (0.025 + dry * 0.03),
      a: 0.35 + random() * 0.65
    }
  })
}

export const stampTilt = (random: Random, max: number): number => (random() - 0.5) * 2 * max

export const stampsAlong = (from: Point, to: Point, spacing: number): Array<Point> => {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const count = Math.floor(length / Math.max(1, spacing))
  return Array.from({ length: count }, (_, index) => {
    const share = ((index + 1) * spacing) / Math.max(1e-9, length)
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
  })
}
