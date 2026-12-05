import { AppConfig } from "../config.ts"
import { FlavorIds, MaxCandles } from "../constants/cake-bakery.ts"
import type { Flavor } from "../constants/cake-bakery.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"
import { clamp } from "./geometry.ts"

const Config = AppConfig.cakeBakery

export interface CakeLevel {
  readonly layers: number
  readonly candles: readonly [number, number]
  readonly flavors: number
  readonly number: boolean
}

export interface CakeOrder {
  readonly layers: ReadonlyArray<Flavor>
  readonly candles: number
  readonly number: boolean
  readonly flavors: ReadonlyArray<Flavor>
}

export const cakeLevel = (level: number): CakeLevel => levelAt(Config.levels, level)

export const makeCakeOrder = (level: number, seed: number): CakeOrder => {
  const spec = cakeLevel(level)
  const random = seededRandom(seed)
  const flavors = shuffle(FlavorIds, random).slice(0, Math.max(2, spec.flavors))
  const layers: Array<Flavor> = []
  while (layers.length < spec.layers) {
    const pool = flavors.filter((flavor) => flavor !== layers.at(-1))
    layers.push(pool[randomInt(random, 0, pool.length - 1)] ?? "vanilla")
  }
  const candles = randomInt(random, spec.candles[0], spec.candles[1])
  return { layers, candles, number: spec.number, flavors: FlavorIds.filter((flavor) => flavors.includes(flavor)) }
}

export const layerFits = (order: CakeOrder, built: number, flavor: string): boolean => order.layers[built] === flavor

export const layersDone = (order: CakeOrder, built: number): boolean => built >= order.layers.length

export const candlesFit = (order: CakeOrder, candles: number): boolean => candles === order.candles

export const clampCandles = (candles: number): number => clamp(candles, 0, MaxCandles)
