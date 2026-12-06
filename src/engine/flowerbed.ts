import { AppConfig } from "../config.ts"
import { FlowerColorIds } from "../constants/flowerbed.ts"
import type { FlowerColor } from "../constants/flowerbed.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.flowerbed

export interface FlowerLevel {
  readonly slots: number
  readonly choices: number
  readonly heights: boolean
  readonly unit: readonly [number, number] | null
  readonly shown: number
}

export interface Flower {
  readonly color: FlowerColor
  readonly tall: boolean
}

export interface FlowerRound {
  readonly plan: ReadonlyArray<Flower>
  readonly shown: number
  readonly pattern: boolean
  readonly heights: boolean
  readonly choices: ReadonlyArray<Flower>
}

export const flowerLevel = (level: number): FlowerLevel => levelAt(Config.levels, level)

export const sameFlower = (a: Flower, b: Flower): boolean => a.color === b.color && a.tall === b.tall

const flowerKey = (flower: Flower): string => `${flower.color}-${flower.tall ? "tall" : "short"}`

const allFlowers = (heights: boolean): ReadonlyArray<Flower> =>
  FlowerColorIds.flatMap((color) =>
    heights
      ? [
          { color, tall: true },
          { color, tall: false }
        ]
      : [{ color, tall: true }]
  )

const distinct = (flowers: ReadonlyArray<Flower>): ReadonlyArray<Flower> => {
  const seen = new Map<string, Flower>()
  for (const flower of flowers) {
    seen.set(flowerKey(flower), seen.get(flowerKey(flower)) ?? flower)
  }
  return [...seen.values()]
}

const unitShapes = (length: number): ReadonlyArray<ReadonlyArray<number>> =>
  length >= 3
    ? [
        [0, 1, 2],
        [0, 0, 1],
        [0, 1, 1]
      ]
    : [[0, 1]]

const fallbackFlower: Flower = { color: "red", tall: true }

const patternPlan = (
  spec: FlowerLevel,
  unitRange: readonly [number, number],
  random: Random
): ReadonlyArray<Flower> => {
  const length = randomInt(random, unitRange[0], unitRange[1])
  const shapes = unitShapes(length)
  const shape = shapes[randomInt(random, 0, shapes.length - 1)] ?? [0, 1]
  const kinds = Math.max(...shape) + 1
  const pool = shuffle(allFlowers(spec.heights), random)
  const picked: Array<Flower> = []
  for (const flower of pool) {
    if (picked.length >= kinds) {
      break
    }
    if (!picked.some((known) => known.color === flower.color)) {
      picked.push(flower)
    }
  }
  const unit = shape.map((index) => picked[index] ?? picked[0] ?? fallbackFlower)
  return Array.from({ length: spec.slots }, (_, index) => unit[index % unit.length] ?? fallbackFlower)
}

const freePlan = (spec: FlowerLevel, random: Random): ReadonlyArray<Flower> => {
  const kinds = shuffle(allFlowers(spec.heights), random).slice(0, Math.min(spec.choices, spec.slots))
  const plan = Array.from({ length: spec.slots }, () => kinds[randomInt(random, 0, kinds.length - 1)] ?? fallbackFlower)
  const first = kinds[0]
  const second = kinds[1]
  if (first !== undefined && second !== undefined && distinct(plan).length < 2) {
    plan[plan.length - 1] = plan[0] !== undefined && sameFlower(plan[0], first) ? second : first
  }
  return plan
}

export const makeFlowerRound = (level: number, seed: number): FlowerRound => {
  const spec = flowerLevel(level)
  const random = seededRandom(seed)
  const plan = spec.unit === null ? freePlan(spec, random) : patternPlan(spec, spec.unit, random)
  const needed = distinct(plan)
  const decoys = shuffle(
    allFlowers(spec.heights).filter((flower) => !needed.some((known) => sameFlower(known, flower))),
    random
  )
  const nearby = decoys.filter((flower) => needed.some((known) => known.color === flower.color))
  const others = decoys.filter((flower) => !nearby.includes(flower))
  const extra = [...nearby, ...others].slice(0, Math.max(0, spec.choices - needed.length))
  return {
    plan,
    shown: Math.min(spec.shown, spec.slots),
    pattern: spec.unit !== null,
    heights: spec.heights,
    choices: shuffle([...needed, ...extra], random)
  }
}

export const flowerFits = (round: FlowerRound, planted: number, flower: Flower): boolean => {
  const wanted = round.plan[planted]
  return wanted !== undefined && sameFlower(wanted, flower)
}

export const isPlanted = (round: FlowerRound, planted: number): boolean => planted >= round.plan.length

export const missKind = (round: FlowerRound, planted: number, flower: Flower): "color" | "height" | null => {
  const wanted = round.plan[planted]
  if (wanted === undefined || sameFlower(wanted, flower)) {
    return null
  }
  return wanted.color === flower.color ? "height" : "color"
}
