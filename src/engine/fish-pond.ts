import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { FishColors } from "../constants/fish-pond.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.fishPond

export interface FishLevel {
  readonly pond: number
  readonly groups: number
  readonly count: readonly [number, number]
  readonly color: boolean
  readonly number: boolean
}

export interface Fish {
  readonly id: number
  readonly color: BasicColor
  readonly x: number
  readonly y: number
  readonly flip: boolean
}

export interface FishWant {
  readonly color: BasicColor | null
  readonly count: number
}

export interface FishRound {
  readonly fish: ReadonlyArray<Fish>
  readonly wants: ReadonlyArray<FishWant>
  readonly number: boolean
}

export const fishLevel = (level: number): FishLevel => levelAt(Config.levels, level)

const pick = (items: ReadonlyArray<BasicColor>, random: () => number): BasicColor =>
  items[randomInt(random, 0, items.length - 1)] ?? "blue"

const spots = (count: number, random: () => number): ReadonlyArray<{ readonly x: number; readonly y: number }> => {
  const columns = Math.ceil(Math.sqrt(count * 1.6))
  const rows = Math.ceil(count / columns)
  const cells = shuffle(
    Array.from({ length: columns * rows }, (_, index) => index),
    random
  ).slice(0, count)
  return cells.map((cell) => {
    const column = cell % columns
    const row = Math.floor(cell / columns)
    return {
      x: Math.round(((column + 0.5 + (random() - 0.5) * 0.35) / columns) * 100),
      y: Math.round(((row + 0.5 + (random() - 0.5) * 0.3) / rows) * 100)
    }
  })
}

export const makeFishRound = (level: number, seed: number): FishRound => {
  const spec = fishLevel(level)
  const random = seededRandom(seed)
  const colors = shuffle(FishColors, random)
  const wants: Array<FishWant> = Array.from({ length: spec.color ? spec.groups : 1 }, (_, index) => ({
    color: spec.color ? (colors[index] ?? "blue") : null,
    count: randomInt(random, spec.count[0], spec.count[1])
  }))
  const wanted = new Set(wants.flatMap((want) => (want.color === null ? [] : [want.color])))
  const others = colors.filter((color) => !wanted.has(color))
  const needed = wants.flatMap((want) =>
    want.color === null ? [] : Array.from({ length: want.count + randomInt(random, 0, 1) }, () => want.color ?? "blue")
  )
  const total = Math.max(spec.pond, wants.reduce((sum, want) => sum + want.count, 0) + 2, needed.length + 2)
  const fillers = Array.from({ length: total - needed.length }, () => pick(spec.color ? others : FishColors, random))
  const places = spots(total, random)
  const fish = shuffle([...needed, ...fillers], random).map((color, id) => ({
    id,
    color,
    x: places[id]?.x ?? 50,
    y: places[id]?.y ?? 50,
    flip: random() < 0.5
  }))
  return { fish, wants, number: spec.number }
}

export const caughtFor = (round: FishRound, caught: ReadonlyArray<number>, want: FishWant): number =>
  want.color === null
    ? caught.length
    : round.fish.filter((fish) => caught.includes(fish.id) && fish.color === want.color).length

export const fishFits = (round: FishRound, caught: ReadonlyArray<number>, id: number): boolean => {
  const fish = round.fish.find((candidate) => candidate.id === id)
  if (fish === undefined || caught.includes(id)) {
    return false
  }
  return round.wants.some(
    (want) => (want.color === null || want.color === fish.color) && caughtFor(round, caught, want) < want.count
  )
}

export const isCatchDone = (round: FishRound, caught: ReadonlyArray<number>): boolean =>
  round.wants.every((want) => caughtFor(round, caught, want) >= want.count)
