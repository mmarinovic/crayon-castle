import { AppConfig } from "../config.ts"
import { BasicColorIds } from "../constants/basic-colors.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { RealThingColors, RealThingIds } from "../constants/real-colors.ts"
import type { RealThing } from "../constants/real-colors.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.realColors

export interface RealLevel {
  readonly crayons: number
}

export interface RealRound {
  readonly thing: RealThing
  readonly color: BasicColor
  readonly crayons: ReadonlyArray<BasicColor>
}

export const realLevel = (level: number): RealLevel => levelAt(Config.levels, level)

export const thingAt = (seed: number, round: number): RealThing => {
  const order = shuffle(RealThingIds, seededRandom(seed))
  return order[round % order.length] ?? "banana"
}

export const makeRealRound = (level: number, seed: number, round: number): RealRound => {
  const thing = thingAt(seed, round)
  const color = RealThingColors[thing]
  const random = seededRandom(seed * 31 + round * 7919 + 1)
  const others = shuffle(
    BasicColorIds.filter((id) => id !== color),
    random
  ).slice(0, Math.max(1, realLevel(level).crayons - 1))
  return { thing, color, crayons: shuffle([color, ...others], random) }
}

export const isRealColor = (round: RealRound, color: string): boolean => round.color === color
