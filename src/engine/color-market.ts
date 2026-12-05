import { oklabDistance } from "./oklab.ts"
import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"
import type { HexColor } from "../domain/coloring.ts"

type MarketKind = "core" | "light" | "dark" | "between" | "fine"

export interface MarketColor {
  readonly id: string
  readonly hex: HexColor
  readonly kind: MarketKind
  readonly family?: string
  readonly parents?: readonly [string, string]
  readonly starter?: boolean
}

interface MarketItem {
  readonly color: string
  readonly shape: string
}

interface MarketOrder {
  readonly color: string
  readonly count: number
}

export interface MarketRound {
  readonly orders: ReadonlyArray<MarketOrder>
  readonly shelf: ReadonlyArray<MarketItem>
}

export type TapResult = "take" | "wrong" | "enough" | "gone"

interface MarketSpec {
  readonly targets: ReadonlyArray<MarketKind>
  readonly starters: boolean
  readonly orders: ReadonlyArray<number>
  readonly near: number
  readonly far: number
  readonly shelf: number
}

export const MarketLevelCount = 9

const FirstSpec: MarketSpec = { targets: ["core"], starters: true, orders: [2], near: 0, far: 2, shelf: 6 }

const Specs: ReadonlyArray<MarketSpec> = [
  FirstSpec,
  { targets: ["core"], starters: false, orders: [3], near: 0, far: 3, shelf: 8 },
  { targets: ["core"], starters: false, orders: [2, 1], near: 0, far: 3, shelf: 9 },
  { targets: ["light", "dark"], starters: false, orders: [2], near: 2, far: 1, shelf: 8 },
  { targets: ["between"], starters: false, orders: [2], near: 2, far: 1, shelf: 8 },
  { targets: ["light", "dark", "between"], starters: false, orders: [2, 1], near: 1, far: 1, shelf: 9 },
  { targets: ["fine"], starters: false, orders: [2], near: 2, far: 1, shelf: 8 },
  { targets: ["fine"], starters: false, orders: [2, 1], near: 2, far: 0, shelf: 10 },
  { targets: ["fine"], starters: false, orders: [1, 1, 1], near: 2, far: 0, shelf: 12 }
]

const specOf = (level: number): MarketSpec => Specs[clamp(level, 1, MarketLevelCount) - 1] ?? FirstSpec

const kinOf = (color: MarketColor, palette: ReadonlyArray<MarketColor>): ReadonlyArray<MarketColor> =>
  palette.filter(
    (other) =>
      other.id !== color.id &&
      ((color.family !== undefined && (other.family === color.family || other.id === color.family)) ||
        (color.parents?.includes(other.id) ?? false))
  )

const nearest = (color: MarketColor, candidates: ReadonlyArray<MarketColor>): ReadonlyArray<MarketColor> =>
  [...candidates].sort((one, two) => oklabDistance(one.hex, color.hex) - oklabDistance(two.hex, color.hex))

export const marketRound = (
  level: number,
  palette: ReadonlyArray<MarketColor>,
  shapes: ReadonlyArray<string>,
  random: Random
): MarketRound => {
  const spec = specOf(level)
  const pool = palette.filter(
    (color) => spec.targets.includes(color.kind) && (!spec.starters || color.starter === true)
  )
  const targets = shuffle(pool, random).slice(0, spec.orders.length)
  const chosen = new Set(targets.map((color) => color.id))
  const distractors: Array<MarketColor> = []
  const add = (color: MarketColor | undefined): void => {
    if (color !== undefined && !chosen.has(color.id)) {
      chosen.add(color.id)
      distractors.push(color)
    }
  }
  for (const target of targets) {
    const fresh = (list: ReadonlyArray<MarketColor>) => list.filter((color) => !chosen.has(color.id))
    const kin = fresh(kinOf(target, palette))
    const close = nearest(target, fresh(palette))
    const picks = [...kin, ...close].slice(0, spec.near)
    picks.forEach(add)
  }
  const farPool = palette.filter((color) => color.kind === "core" && (!spec.starters || color.starter === true))
  shuffle(farPool, random)
    .filter((color) => !chosen.has(color.id))
    .slice(0, spec.far)
    .forEach(add)
  const ordered = targets.map((color, index) => ({ color: color.id, count: spec.orders[index] ?? 1 }))
  const wanted = ordered.flatMap((order) => Array.from({ length: order.count }, () => order.color))
  const spare = Math.max(0, spec.shelf - wanted.length)
  const filler = Array.from({ length: spare }, (_, index) => distractors[index % Math.max(1, distractors.length)]?.id)
  const colors = [...wanted, ...filler.filter((id): id is string => id !== undefined)]
  const pickedShapes = shuffle(shapes, random)
  const shelf = shuffle(
    colors.map((color, index) => ({ color, shape: pickedShapes[index % pickedShapes.length] ?? "ball" })),
    random
  )
  return { orders: ordered, shelf }
}

export const leftFor = (round: MarketRound, taken: ReadonlyArray<number>, color: string): number => {
  const order = round.orders.find((entry) => entry.color === color)
  const got = taken.filter((index) => round.shelf[index]?.color === color).length
  return order === undefined ? 0 : Math.max(0, order.count - got)
}

export const tapResult = (round: MarketRound, taken: ReadonlyArray<number>, index: number): TapResult => {
  const item = round.shelf[index]
  if (item === undefined || taken.includes(index)) {
    return "gone"
  }
  if (!round.orders.some((order) => order.color === item.color)) {
    return "wrong"
  }
  return leftFor(round, taken, item.color) > 0 ? "take" : "enough"
}

export const isOrderDone = (round: MarketRound, taken: ReadonlyArray<number>): boolean =>
  round.orders.every((order) => leftFor(round, taken, order.color) === 0)

export const currentAsk = (round: MarketRound, taken: ReadonlyArray<number>): string | null =>
  round.orders.find((order) => leftFor(round, taken, order.color) > 0)?.color ?? null

export const hintIndex = (round: MarketRound, taken: ReadonlyArray<number>): number | null => {
  const ask = currentAsk(round, taken)
  const index = round.shelf.findIndex((item, at) => item.color === ask && !taken.includes(at))
  return ask === null || index < 0 ? null : index
}

export interface ShelfRules {
  readonly wideTwoRowsUpTo: number
  readonly tallTwoColumnsUpTo: number
}

export interface ShelfGrid {
  readonly wide: { readonly columns: number; readonly rows: number }
  readonly tall: { readonly columns: number; readonly rows: number }
}

export const shelfGrid = (count: number, rules: ShelfRules): ShelfGrid => {
  const rows = count <= rules.wideTwoRowsUpTo ? 2 : 3
  const columns = count <= rules.tallTwoColumnsUpTo ? 2 : 3
  return {
    wide: { columns: Math.ceil(count / rows), rows },
    tall: { columns, rows: Math.ceil(count / columns) }
  }
}
