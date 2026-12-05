import { AppConfig } from "../config.ts"
import { ShadeMix, SortGray, SortHueIds, SortHues, SortShadeIds, ToyKindIds } from "../constants/color-sort.ts"
import type { SortHue, SortShade, ToyKind } from "../constants/color-sort.ts"
import { mixOklab } from "./oklab.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.colorSort

export type SortMode = "hue" | "shade"

export interface SortLevel {
  readonly mode: SortMode
  readonly baskets: number
  readonly toys: number
  readonly hues: number
}

export interface SortBasket {
  readonly id: string
  readonly color: string
}

export interface SortToy {
  readonly id: string
  readonly kind: ToyKind
  readonly color: string
  readonly basket: string
}

export interface SortRound {
  readonly mode: SortMode
  readonly baskets: ReadonlyArray<SortBasket>
  readonly toys: ReadonlyArray<SortToy>
}

export const sortLevel = (level: number): SortLevel => levelAt(Config.levels, level)

const mixShade = (base: string, shade: SortShade): string => {
  const mix = ShadeMix[shade]
  return mixOklab(base, mix.toward, mix.amount)
}

export const shadeOf = (hue: SortHue, shade: SortShade): string => mixShade(SortHues[hue], shade)

const shadesFor = (count: number): ReadonlyArray<SortShade> =>
  count >= 3 ? SortShadeIds : SortShadeIds.filter((shade) => shade !== "middle")

const dealt = <A>(items: ReadonlyArray<A>, count: number, random: () => number): ReadonlyArray<A> => {
  const base = Array.from({ length: count }, (_, index) => items[index % items.length]).filter(
    (item): item is A => item !== undefined
  )
  return shuffle(base, random)
}

const kindAt = (random: () => number): ToyKind => ToyKindIds[randomInt(random, 0, ToyKindIds.length - 1)] ?? "ball"

export const makeSortRound = (level: number, seed: number): SortRound => {
  const spec = sortLevel(level)
  const random = seededRandom(seed)
  const hues = shuffle(SortHueIds, random)
  if (spec.mode === "hue") {
    const picked = hues.slice(0, spec.baskets)
    const baskets = picked.map((hue) => ({ id: hue, color: SortHues[hue] }))
    const toys = dealt(picked, spec.toys, random).map((hue, index) => ({
      id: `toy-${index}`,
      kind: kindAt(random),
      color: SortHues[hue],
      basket: hue
    }))
    return { mode: "hue", baskets, toys }
  }
  const shades = shadesFor(spec.baskets)
  const toyHues = hues.slice(0, spec.hues)
  const basketHue = toyHues[0] ?? "blue"
  const basketBase = spec.hues > 1 ? SortGray : SortHues[basketHue]
  const baskets = shades.map((shade) => ({ id: shade, color: mixShade(basketBase, shade) }))
  const toys = dealt(shades, spec.toys, random).map((shade, index) => {
    const hue = toyHues[index % toyHues.length] ?? basketHue
    return { id: `toy-${index}`, kind: kindAt(random), color: shadeOf(hue, shade), basket: shade }
  })
  return { mode: "shade", baskets, toys }
}

export const toyAt = (round: SortRound, sorted: number): SortToy | null => round.toys[sorted] ?? null

export const sortsInto = (round: SortRound, sorted: number, basket: string): boolean =>
  toyAt(round, sorted)?.basket === basket

export const isSorted = (round: SortRound, sorted: number): boolean => sorted >= round.toys.length

export const countIn = (round: SortRound, sorted: number, basket: string): number =>
  round.toys.slice(0, sorted).filter((toy) => toy.basket === basket).length
