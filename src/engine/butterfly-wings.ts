import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { WingAreaIds, WingColors, WingShapes } from "../constants/butterfly-wings.ts"
import type { WingArea } from "../constants/butterfly-wings.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.butterflyWings

export interface WingLevel {
  readonly areas: number
  readonly crayons: number
}

export interface Butterfly {
  readonly areas: ReadonlyArray<WingArea>
  readonly colors: Readonly<Partial<Record<WingArea, BasicColor>>>
  readonly crayons: ReadonlyArray<BasicColor>
}

export const wingLevel = (level: number): WingLevel => levelAt(Config.levels, level)

export const makeButterfly = (level: number, seed: number): Butterfly => {
  const spec = wingLevel(level)
  const random = seededRandom(seed)
  const areas = WingAreaIds.slice(0, spec.areas)
  const crayons = shuffle(WingColors, random).slice(0, Math.max(2, spec.crayons))
  const colors: Partial<Record<WingArea, BasicColor>> = {}
  areas.forEach((area, index) => {
    const parent = WingShapes[area].on
    const below = parent === null ? null : (colors[parent] ?? null)
    const choices = crayons.filter((color) => color !== below && (index > 1 || color !== colors.upper))
    const pool = choices.length > 0 ? choices : crayons
    colors[area] = pool[randomInt(random, 0, pool.length - 1)] ?? "red"
  })
  return { areas, colors, crayons }
}

export const targetOf = (butterfly: Butterfly, area: WingArea): BasicColor | null => butterfly.colors[area] ?? null

export const paintFits = (butterfly: Butterfly, area: WingArea, color: string): boolean =>
  targetOf(butterfly, area) === color

export const isButterflyDone = (butterfly: Butterfly, painted: ReadonlyArray<string>): boolean =>
  butterfly.areas.every((area) => painted.includes(area))
