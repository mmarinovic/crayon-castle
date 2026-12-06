import type { Point } from "./geometry.ts"
import { clamp } from "./geometry.ts"
import { mixOklab } from "./oklab.ts"
import type { Random } from "./random.ts"

export const BubbleWands = ["big", "stream", "foam"] as const
export type BubbleWand = (typeof BubbleWands)[number]

export interface Bubble {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly phase: number
  readonly life: number
}

export interface RingPrint {
  readonly radii: ReadonlyArray<number>
  readonly inner: number
  readonly film: number
  readonly dots: ReadonlyArray<{ readonly x: number; readonly y: number; readonly r: number }>
}

export interface GrowRules {
  readonly startRadius: number
  readonly maxRadius: number
  readonly growPerSecond: number
}

export interface DriftRules {
  readonly rise: number
  readonly wobble: number
}

const between = (random: Random, range: readonly [number, number]): number =>
  range[0] + random() * (range[1] - range[0])

export const bubbleRadius = (seconds: number, rules: GrowRules): number =>
  clamp(rules.startRadius + Math.max(0, seconds) * rules.growPerSecond, rules.startRadius, rules.maxRadius)

export const makeBubble = (random: Random, at: Point, r: number, life: readonly [number, number]): Bubble => ({
  x: at.x,
  y: at.y,
  r,
  phase: random() * Math.PI * 2,
  life: between(random, life)
})

export const foamBubbles = (
  random: Random,
  center: Point,
  options: {
    readonly count: number
    readonly spread: number
    readonly radius: readonly [number, number]
    readonly life: readonly [number, number]
  }
): Array<Bubble> =>
  Array.from({ length: options.count }, (_, index) => {
    const angle = random() * Math.PI * 2
    const reach = index === 0 ? 0 : Math.sqrt(random()) * options.spread
    return makeBubble(
      random,
      { x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach },
      between(random, options.radius),
      options.life
    )
  })

export const streamCount = (travelled: number, gap: number): number => Math.max(0, Math.floor(travelled / gap))

export const driftAt = (bubble: Bubble, seconds: number, rules: DriftRules): Point => {
  const t = Math.max(0, seconds)
  const lift = rules.rise * t * (40 / Math.max(20, bubble.r)) ** 0.5
  return {
    x: bubble.x + Math.sin(bubble.phase + t * 2.4) * rules.wobble * Math.min(1, t * 1.5),
    y: bubble.y - lift
  }
}

export const isPopped = (bubble: Bubble, ms: number): boolean => ms >= bubble.life

export const hitBubble = (bubbles: ReadonlyArray<Point & { readonly r: number }>, at: Point): number => {
  for (let index = bubbles.length - 1; index >= 0; index--) {
    const bubble = bubbles[index]
    if (bubble !== undefined && Math.hypot(at.x - bubble.x, at.y - bubble.y) <= bubble.r) {
      return index
    }
  }
  return -1
}

export const ringPrint = (random: Random, r: number): RingPrint => {
  const steps = 48
  const bumps = Array.from({ length: 5 }, () => ({ k: 3 + Math.floor(random() * 6), a: random() * 0.012, p: random() }))
  const radii = Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2
    const wave = bumps.reduce((sum, bump) => sum + Math.sin(angle * bump.k + bump.p * Math.PI * 2) * bump.a, 0)
    return r * (1 + wave)
  })
  const dots = Array.from({ length: 2 + Math.floor(random() * 5) }, () => {
    const angle = random() * Math.PI * 2
    const reach = r * (1.05 + random() * 0.35)
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, r: r * (0.025 + random() * 0.05) }
  })
  return { radii, inner: 0.72 + random() * 0.12, film: 0.08 + random() * 0.08, dots }
}

export const bubbleTint = (ink: string, random: Random, amount: number): string =>
  mixOklab(ink, "#ffffff", random() * amount)

export const trimOldest = <A>(items: ReadonlyArray<A>, max: number): Array<A> =>
  items.length > max ? items.slice(items.length - max) : [...items]
