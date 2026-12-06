import type { Point } from "./geometry.ts"
import { clamp } from "./geometry.ts"
import type { Random } from "./random.ts"

export const SplatterBrushes = ["mist", "flick", "blob"] as const
export type SplatterBrush = (typeof SplatterBrushes)[number]

export interface BrushRules {
  readonly count: number
  readonly size: readonly [number, number]
  readonly spread: number
  readonly dab: number
}

export interface FlickRules {
  readonly minPull: number
  readonly maxPull: number
  readonly reach: number
  readonly dabRadius: number
}

export interface Drop {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly angle: number
  readonly stretch: number
  readonly delay: number
}

export interface Sheet {
  readonly width: number
  readonly height: number
}

export interface Splat {
  readonly radii: ReadonlyArray<number>
  readonly beads: ReadonlyArray<{ readonly x: number; readonly y: number; readonly r: number }>
}

export const flickPower = (pull: Point, rules: FlickRules): number => {
  const length = Math.hypot(pull.x, pull.y)
  return length < rules.minPull ? 0 : clamp((length - rules.minPull) / (rules.maxPull - rules.minPull), 0, 1)
}

export const throwAngle = (pull: Point): number => Math.atan2(-pull.y, -pull.x)

export const roomAhead = (origin: Point, angle: number, sheet: Sheet): number => {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const across = dx > 1e-9 ? (sheet.width - origin.x) / dx : dx < -1e-9 ? -origin.x / dx : Infinity
  const down = dy > 1e-9 ? (sheet.height - origin.y) / dy : dy < -1e-9 ? -origin.y / dy : Infinity
  return Math.max(0, Math.min(across, down))
}

export const flickDrops = (
  random: Random,
  origin: Point,
  pull: Point,
  brush: BrushRules,
  rules: FlickRules,
  sheet?: Sheet
): Array<Drop> => {
  const power = flickPower(pull, rules)
  if (power === 0) {
    return dabDrops(random, origin, brush, rules)
  }
  const angle = throwAngle(pull)
  const wanted = rules.reach * (0.25 + 0.75 * power)
  const reach =
    sheet === undefined ? wanted : Math.max(rules.dabRadius, Math.min(wanted, roomAhead(origin, angle, sheet) * 0.92))
  const count = Math.round(brush.count * (0.6 + 0.4 * power))
  return Array.from({ length: count }, () => {
    const travel = 0.15 + 0.85 * Math.sqrt(random())
    const turn = angle + (random() - 0.5) * 2 * brush.spread * (1.2 - travel * 0.4)
    const size = brush.size[0] + random() * (brush.size[1] - brush.size[0])
    const far = travel * reach
    return {
      x: origin.x + Math.cos(turn) * far,
      y: origin.y + Math.sin(turn) * far,
      r: size * (1.15 - 0.45 * travel),
      angle: turn,
      stretch: 1 + power * travel * 1.6,
      delay: travel
    }
  })
}

export const dabDrops = (random: Random, origin: Point, brush: BrushRules, rules: FlickRules): Array<Drop> =>
  Array.from({ length: brush.dab }, (_, index) => {
    const angle = random() * Math.PI * 2
    const far = index === 0 ? 0 : Math.sqrt(random()) * rules.dabRadius
    const size = brush.size[0] + random() * (brush.size[1] - brush.size[0])
    return {
      x: origin.x + Math.cos(angle) * far,
      y: origin.y + Math.sin(angle) * far,
      r: index === 0 ? brush.size[1] * 1.2 : size * (1 - (far / Math.max(1, rules.dabRadius)) * 0.5),
      angle,
      stretch: 1 + random() * 0.3,
      delay: far / Math.max(1, rules.dabRadius)
    }
  })

export const splatShape = (random: Random, stretch: number): Splat => {
  const steps = 28
  const lobes = Array.from({ length: 4 }, () => ({ k: 3 + Math.floor(random() * 6), a: 0.04 + random() * 0.1 }))
  const shift = random() * Math.PI * 2
  const radii = Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2
    return 1 + lobes.reduce((sum, lobe) => sum + Math.sin(angle * lobe.k + shift) * lobe.a, 0)
  })
  const beads = Array.from({ length: Math.floor(random() * 4) + Math.round(stretch) }, (_, index) => {
    const behind = index % 2 === 0
    const angle = behind ? Math.PI + (random() - 0.5) * 0.5 : random() * Math.PI * 2
    const far = behind ? 1.3 + index * 0.55 * stretch : 1.2 + random() * 0.8
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, r: 0.12 + random() * 0.22 }
  })
  return { radii, beads }
}
