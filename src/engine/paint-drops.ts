import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"
import { NoDrops } from "./mix.ts"
import type { Drops } from "./mix.ts"

type DropKind = "fill" | "partner" | "snapshot" | "compare" | "add" | "takeAway"
export type DropPaint = "red" | "yellow" | "blue"
export type DotLayout = "organized" | "scattered"

const DropPaints: ReadonlyArray<DropPaint> = ["red", "yellow", "blue"]

export interface DropsLevel {
  readonly kinds: ReadonlyArray<DropKind>
  readonly fill: readonly [number, number]
  readonly snap: readonly [number, number]
  readonly flashMs: number
  readonly scattered: number
  readonly compare: readonly [number, number]
  readonly compareGap: number
  readonly fewer: boolean
  readonly whole: number
  readonly sum: number
}

export interface Dot {
  readonly x: number
  readonly y: number
}

export type DropRound =
  | { readonly kind: "fill"; readonly target: number; readonly paint: DropPaint }
  | {
      readonly kind: "partner"
      readonly have: number
      readonly whole: number
      readonly paint: DropPaint
      readonly other: DropPaint
    }
  | {
      readonly kind: "snapshot"
      readonly count: number
      readonly layout: DotLayout
      readonly flashMs: number
      readonly paint: DropPaint
      readonly dots: ReadonlyArray<Dot>
      readonly choices: ReadonlyArray<number>
    }
  | {
      readonly kind: "compare"
      readonly left: number
      readonly right: number
      readonly ask: "more" | "fewer"
      readonly paints: readonly [DropPaint, DropPaint]
      readonly leftDots: ReadonlyArray<Dot>
      readonly rightDots: ReadonlyArray<Dot>
    }
  | {
      readonly kind: "add"
      readonly first: number
      readonly second: number
      readonly paint: DropPaint
      readonly other: DropPaint
      readonly choices: ReadonlyArray<number>
    }
  | {
      readonly kind: "takeAway"
      readonly start: number
      readonly remove: number
      readonly paint: DropPaint
      readonly choices: ReadonlyArray<number>
    }

export type FillCheck = "ok" | "few" | "many"

const pick = <A>(items: ReadonlyArray<A>, random: Random, fallback: A): A =>
  items[Math.floor(random() * items.length)] ?? fallback

const otherPaint = (paint: DropPaint, random: Random): DropPaint =>
  pick(
    DropPaints.filter((candidate) => candidate !== paint),
    random,
    "yellow"
  )

export const numberChoices = (
  answer: number,
  min: number,
  max: number,
  random: Random,
  count = 3
): ReadonlyArray<number> => {
  const near = [answer - 1, answer + 1, answer - 2, answer + 2, answer - 3, answer + 3].filter(
    (value) => value >= min && value <= max && value !== answer
  )
  const others = shuffle(near.slice(0, 4), random).slice(0, Math.max(0, count - 1))
  return [answer, ...others].sort((a, b) => a - b)
}

const dicePatterns: ReadonlyArray<ReadonlyArray<Dot>> = [
  [],
  [{ x: 0.5, y: 0.5 }],
  [
    { x: 0.32, y: 0.32 },
    { x: 0.68, y: 0.68 }
  ],
  [
    { x: 0.3, y: 0.3 },
    { x: 0.5, y: 0.5 },
    { x: 0.7, y: 0.7 }
  ],
  [
    { x: 0.32, y: 0.32 },
    { x: 0.68, y: 0.32 },
    { x: 0.32, y: 0.68 },
    { x: 0.68, y: 0.68 }
  ],
  [
    { x: 0.3, y: 0.3 },
    { x: 0.7, y: 0.3 },
    { x: 0.5, y: 0.5 },
    { x: 0.3, y: 0.7 },
    { x: 0.7, y: 0.7 }
  ],
  [
    { x: 0.32, y: 0.28 },
    { x: 0.68, y: 0.28 },
    { x: 0.32, y: 0.5 },
    { x: 0.68, y: 0.5 },
    { x: 0.32, y: 0.72 },
    { x: 0.68, y: 0.72 }
  ]
]

const framePattern = (count: number): ReadonlyArray<Dot> => {
  const top = Math.min(5, count)
  return Array.from({ length: count }, (_, index) => {
    const row = index < 5 ? 0 : 1
    const along = index < 5 ? index : index - 5
    const inRow = row === 0 ? top : count - 5
    const start = 0.5 - ((inRow - 1) * 0.15) / 2
    return { x: start + along * 0.15, y: count > 5 ? (row === 0 ? 0.4 : 0.6) : 0.5 }
  })
}

const scatteredDots = (count: number, random: Random): ReadonlyArray<Dot> => {
  const dots: Array<Dot> = []
  const gap = count <= 5 ? 0.18 : count <= 8 ? 0.15 : 0.135
  let tries = 0
  while (dots.length < count && tries < 4000) {
    tries++
    const angle = random() * Math.PI * 2
    const radius = Math.sqrt(random()) * (count > 7 ? 0.31 : 0.27)
    const dot = { x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius }
    if (dots.every((other) => Math.hypot(other.x - dot.x, other.y - dot.y) >= gap)) {
      dots.push(dot)
    }
  }
  return dots.length === count ? dots : framePattern(count)
}

export const splatDots = (count: number, layout: DotLayout, random: Random): ReadonlyArray<Dot> =>
  layout === "scattered" ? scatteredDots(count, random) : (dicePatterns[count] ?? framePattern(count))

const kindFor = (level: DropsLevel, index: number): DropKind =>
  level.kinds[index % Math.max(1, level.kinds.length)] ?? "fill"

export const dealRound = (level: DropsLevel, index: number, random: Random): DropRound => {
  const kind = kindFor(level, index)
  const paint = pick(DropPaints, random, "blue")
  switch (kind) {
    case "fill":
      return { kind, target: randomInt(random, level.fill[0], level.fill[1]), paint }
    case "partner": {
      const have = randomInt(random, Math.max(1, level.whole - 9), level.whole - 1)
      return { kind, have, whole: level.whole, paint, other: otherPaint(paint, random) }
    }
    case "snapshot": {
      const count = randomInt(random, level.snap[0], level.snap[1])
      const layout: DotLayout = random() < level.scattered ? "scattered" : "organized"
      return {
        kind,
        count,
        layout,
        flashMs: level.flashMs,
        paint,
        dots: splatDots(count, layout, random),
        choices: numberChoices(count, 1, Math.max(level.snap[1] + 1, 4), random)
      }
    }
    case "compare": {
      const [low, high] = level.compare
      const gap = Math.max(1, Math.min(level.compareGap, high - low))
      const small = randomInt(random, low, high - gap)
      const big = randomInt(random, small + gap, high)
      const bigLeft = random() < 0.5
      const left = bigLeft ? big : small
      const right = bigLeft ? small : big
      const layoutOf = (count: number): DotLayout =>
        count > 6 || random() < level.scattered ? "scattered" : "organized"
      return {
        kind,
        left,
        right,
        ask: level.fewer && random() < 0.5 ? "fewer" : "more",
        paints: [paint, otherPaint(paint, random)],
        leftDots: splatDots(left, layoutOf(left), random),
        rightDots: splatDots(right, layoutOf(right), random)
      }
    }
    case "add": {
      const first = randomInt(random, 2, Math.max(2, level.sum - 2))
      const second = randomInt(random, 1, clamp(level.sum - first, 1, 9))
      return {
        kind,
        first,
        second,
        paint,
        other: otherPaint(paint, random),
        choices: numberChoices(first + second, 1, level.sum + 2, random)
      }
    }
    case "takeAway": {
      const start = randomInt(random, 4, Math.max(4, Math.min(level.sum, 20)))
      const remove = randomInt(random, 1, Math.min(5, start - 1))
      return { kind, start, remove, paint, choices: numberChoices(start - remove, 0, start, random) }
    }
  }
}

export const fillCheck = (have: number, need: number): FillCheck =>
  have === need ? "ok" : have < need ? "few" : "many"

export const dropGoal = (round: DropRound): number =>
  round.kind === "fill" ? round.target : round.kind === "partner" ? round.whole : 0

export const dropStart = (round: DropRound): number => (round.kind === "partner" ? round.have : 0)

export const answerOf = (round: DropRound): number => {
  switch (round.kind) {
    case "fill":
      return round.target
    case "partner":
      return round.whole - round.have
    case "snapshot":
      return round.count
    case "compare":
      return (round.ask === "more") === round.left > round.right ? 0 : 1
    case "add":
      return round.first + round.second
    case "takeAway":
      return round.start - round.remove
  }
}

export const frameCount = (total: number): number => Math.max(1, Math.ceil(total / 10))

export const frameSize = (round: DropRound): number => {
  switch (round.kind) {
    case "fill":
      return frameCount(round.target) * 10
    case "partner":
      return frameCount(round.whole) * 10
    case "add":
      return frameCount(round.first + round.second) * 10
    case "takeAway":
      return frameCount(round.start) * 10
    case "snapshot":
    case "compare":
      return 10
  }
}

export const droppedPaint = (round: DropRound): DropPaint =>
  round.kind === "partner" ? round.other : round.kind === "fill" ? round.paint : "blue"

export const dropsCounted = (round: DropRound): number => {
  switch (round.kind) {
    case "fill":
      return round.target
    case "partner":
      return round.whole
    case "snapshot":
      return round.count
    case "compare":
      return round.left + round.right
    case "add":
      return round.first + round.second
    case "takeAway":
      return round.start
  }
}

const pigment = (paint: DropPaint, count: number) => ({ [paint]: count })

export const jarDrops = (round: DropRound): Drops =>
  round.kind === "partner"
    ? { ...NoDrops, ...pigment(round.paint, round.have), ...pigment(round.other, round.whole - round.have) }
    : round.kind === "add"
      ? { ...NoDrops, ...pigment(round.paint, round.first), ...pigment(round.other, round.second) }
      : round.kind === "compare"
        ? { ...NoDrops, ...pigment(round.paints[0], 1), ...pigment(round.paints[1], 1) }
        : { ...NoDrops, ...pigment(round.paint, 1) }

export interface FrameDrop {
  readonly paint: DropPaint
  readonly soaked: boolean
  readonly fresh: boolean
  readonly removable: boolean
}

export const frameCells = (round: DropRound, dropped: number, fresh: boolean): ReadonlyArray<FrameDrop | null> =>
  Array.from({ length: frameSize(round) }, (_, index): FrameDrop | null => {
    switch (round.kind) {
      case "fill":
        return index < dropped
          ? { paint: round.paint, soaked: false, fresh: fresh && index === dropped - 1, removable: true }
          : null
      case "partner":
        return index < round.have
          ? { paint: round.paint, soaked: false, fresh: false, removable: false }
          : index < round.have + dropped
            ? { paint: round.other, soaked: false, fresh: fresh && index === round.have + dropped - 1, removable: true }
            : null
      case "add":
        return index < round.first
          ? { paint: round.paint, soaked: false, fresh: false, removable: false }
          : index < round.first + round.second
            ? { paint: round.other, soaked: false, fresh: false, removable: false }
            : null
      case "takeAway":
        return index < round.start
          ? { paint: round.paint, soaked: index >= round.start - round.remove, fresh: false, removable: false }
          : null
      case "snapshot":
      case "compare":
      default:
        return null
    }
  })
