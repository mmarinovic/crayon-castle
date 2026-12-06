import { AppConfig } from "../config.ts"
import { ToppingIds } from "../constants/pizza-maker.ts"
import type { Topping } from "../constants/pizza-maker.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"
import type { Point } from "./geometry.ts"

const Config = AppConfig.pizzaMaker

export interface PizzaLevel {
  readonly kinds: number
  readonly counts: readonly [number, number]
  readonly halves: boolean
  readonly extra: number
  readonly digits: boolean
}

export interface ToppingAsk {
  readonly topping: Topping
  readonly count: number
}

export interface PizzaOrder {
  readonly halves: ReadonlyArray<ReadonlyArray<ToppingAsk>>
  readonly toppings: ReadonlyArray<Topping>
  readonly digits: boolean
}

export interface PlacedTopping {
  readonly topping: Topping
  readonly half: number
  readonly spot: number
}

export interface PizzaMiss {
  readonly half: number
  readonly topping: Topping
}

export interface Spot {
  readonly x: number
  readonly y: number
  readonly turn: number
}

export const pizzaLevel = (level: number): PizzaLevel => levelAt(Config.levels, level)

export const makePizzaOrder = (level: number, seed: number): PizzaOrder => {
  const spec = pizzaLevel(level)
  const random = seededRandom(seed)
  const pool = shuffle(ToppingIds, random)
  const halfCount = spec.halves ? 2 : 1
  const halves = Array.from({ length: halfCount }, (_, half) =>
    pool.slice(half * spec.kinds, (half + 1) * spec.kinds).map((topping) => ({
      topping,
      count: randomInt(random, spec.counts[0], spec.counts[1])
    }))
  )
  const asked = new Set(halves.flat().map((ask) => ask.topping))
  const decoys = new Set(pool.filter((topping) => !asked.has(topping)).slice(0, spec.extra))
  const toppings = ToppingIds.filter((topping) => asked.has(topping) || decoys.has(topping))
  return { halves, toppings, digits: spec.digits }
}

export const freeOrder: PizzaOrder = { halves: [[]], toppings: ToppingIds, digits: false }

export const spotsFor = (halves: number): number => (halves > 1 ? Config.spotsPerHalf : Config.spotsWhole)

export const countOn = (placed: ReadonlyArray<PlacedTopping>, half: number, topping: Topping): number =>
  placed.filter((item) => item.half === half && item.topping === topping).length

export const freeSpot = (placed: ReadonlyArray<PlacedTopping>, half: number, halves: number): number | null => {
  const used = new Set(placed.flatMap((item) => (item.half === half ? [item.spot] : [])))
  for (let spot = 0; spot < spotsFor(halves); spot++) {
    if (!used.has(spot)) {
      return spot
    }
  }
  return null
}

export const placeTopping = (
  placed: ReadonlyArray<PlacedTopping>,
  topping: Topping,
  half: number,
  halves: number
): ReadonlyArray<PlacedTopping> => {
  const spot = freeSpot(placed, half, halves)
  return spot === null ? placed : [...placed, { topping, half, spot }]
}

export const removeTopping = (placed: ReadonlyArray<PlacedTopping>, index: number): ReadonlyArray<PlacedTopping> =>
  placed.filter((_, at) => at !== index)

export const firstMiss = (order: PizzaOrder, placed: ReadonlyArray<PlacedTopping>): PizzaMiss | null => {
  for (const [half, asks] of order.halves.entries()) {
    for (const ask of asks) {
      if (countOn(placed, half, ask.topping) !== ask.count) {
        return { half, topping: ask.topping }
      }
    }
    const stray = placed.find((item) => item.half === half && !asks.some((ask) => ask.topping === item.topping))
    if (stray !== undefined) {
      return { half, topping: stray.topping }
    }
  }
  return null
}

export const orderMet = (order: PizzaOrder, placed: ReadonlyArray<PlacedTopping>): boolean =>
  firstMiss(order, placed) === null

const goldenTurn = Math.PI * (3 - Math.sqrt(5))

const sunflower = (index: number, total: number): Point => {
  const radius = 0.72 * Math.sqrt((index + 0.5) / total)
  const angle = index * goldenTurn
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
}

export const spotAt = (spot: number, half: number, halves: number): Spot => {
  const count = spotsFor(halves)
  const turn = (spot * 47 + half * 90) % 360
  if (halves <= 1) {
    return { ...sunflower(spot, count), turn }
  }
  const side = half === 0 ? -1 : 1
  const total = count * 2 + 6
  const points = Array.from({ length: total }, (_, index) => sunflower(index, total)).filter(
    (point) => point.x * side > 0.09
  )
  const point = points[spot] ?? { x: side * 0.4, y: 0 }
  return { ...point, turn }
}
