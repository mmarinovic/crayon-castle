import { AppConfig } from "../config.ts"
import { BubbleTargets } from "../constants/bubble-pop.ts"
import { NamedShadeIds, PlainShadeIds, ShadeInks } from "../constants/named-shades.ts"
import type { NamedShade } from "../constants/named-shades.ts"
import { oklabDistance } from "./oklab.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.bubblePop

export interface BubbleLevel {
  readonly bubbles: number
  readonly count: readonly [number, number]
  readonly riseSeconds: number
  readonly colors: number
  readonly similar: boolean
}

export interface Bubble {
  readonly id: number
  readonly color: NamedShade
  readonly x: number
  readonly phase: number
  readonly size: number
}

export interface BubbleRound {
  readonly target: NamedShade
  readonly count: number
  readonly riseSeconds: number
  readonly bubbles: ReadonlyArray<Bubble>
}

export const bubbleLevel = (level: number): BubbleLevel => levelAt(Config.levels, level)

const closest = (target: NamedShade, pool: ReadonlyArray<NamedShade>): ReadonlyArray<NamedShade> =>
  [...pool]
    .filter((color) => color !== target)
    .sort((a, b) => oklabDistance(ShadeInks[target], ShadeInks[a]) - oklabDistance(ShadeInks[target], ShadeInks[b]))

export const makeBubbleRound = (level: number, seed: number): BubbleRound => {
  const spec = bubbleLevel(level)
  const random = seededRandom(seed)
  const target = BubbleTargets[randomInt(random, 0, BubbleTargets.length - 1)] ?? "blue"
  const others = spec.similar
    ? closest(target, NamedShadeIds).slice(0, spec.colors - 1)
    : shuffle(closest(target, PlainShadeIds).slice(3), random).slice(0, spec.colors - 1)
  const count = randomInt(random, spec.count[0], spec.count[1])
  const wanted = Math.min(spec.bubbles - others.length, count + Config.spares)
  const fillers = Array.from({ length: spec.bubbles - wanted }, (_, index) => others[index % others.length] ?? "gray")
  const colors = shuffle([...Array.from({ length: wanted }, () => target), ...fillers], random)
  const lanes = shuffle(
    Array.from({ length: colors.length }, (_, index) => index),
    random
  )
  const bubbles = colors.map((color, id) => ({
    id,
    color,
    x: Math.round((((lanes[id] ?? 0) + 0.5) / colors.length) * 84 + 8),
    phase: id / colors.length,
    size: 0.85 + random() * 0.3
  }))
  return { target, count, riseSeconds: spec.riseSeconds, bubbles }
}

export const poppedTargets = (round: BubbleRound, popped: ReadonlyArray<number>): number =>
  round.bubbles.filter((bubble) => popped.includes(bubble.id) && bubble.color === round.target).length

export const bubbleFits = (round: BubbleRound, popped: ReadonlyArray<number>, id: number): boolean => {
  const bubble = round.bubbles.find((candidate) => candidate.id === id)
  return (
    bubble !== undefined &&
    !popped.includes(id) &&
    bubble.color === round.target &&
    poppedTargets(round, popped) < round.count
  )
}

export const isPopDone = (round: BubbleRound, popped: ReadonlyArray<number>): boolean =>
  poppedTargets(round, popped) >= round.count
