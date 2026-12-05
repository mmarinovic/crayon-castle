import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export interface HuntDeal<C extends string> {
  readonly colors: ReadonlyArray<C>
  readonly targets: ReadonlyArray<C>
}

export interface HuntDealOptions {
  readonly rounds: number
  readonly minPerColor: number
  readonly maxPerColor: number
}

export interface HuntPoint {
  readonly x: number
  readonly y: number
}

export const dealHunt = <C extends string>(
  objects: number,
  palette: ReadonlyArray<C>,
  options: HuntDealOptions,
  random: Random
): HuntDeal<C> => {
  const targets = shuffle(palette, random).slice(0, Math.min(options.rounds, palette.length))
  const slots = shuffle(
    Array.from({ length: objects }, (_, index) => index),
    random
  )
  const colors: Array<C | undefined> = Array.from({ length: objects }, () => undefined)
  const counts = new Map<C, number>()
  const give = (slot: number, color: C) => {
    colors[slot] = color
    counts.set(color, (counts.get(color) ?? 0) + 1)
  }
  const share = Math.max(1, Math.floor(objects / Math.max(1, palette.length)))
  let next = 0
  for (const target of targets) {
    const wanted = clamp(randomInt(random, share - 1, share + 1), options.minPerColor, options.maxPerColor)
    for (let count = 0; count < wanted && next < slots.length; count++) {
      give(slots[next] ?? 0, target)
      next++
    }
  }
  const order = shuffle(palette, random)
  let turn = 0
  for (; next < slots.length; next++) {
    const open = order.filter((color) => !targets.includes(color) || (counts.get(color) ?? 0) < options.maxPerColor)
    const pool = open.length > 0 ? open : order
    const fewest = Math.min(...pool.map((color) => counts.get(color) ?? 0))
    const lowest = pool.filter((color) => (counts.get(color) ?? 0) === fewest)
    const color = lowest[turn % lowest.length] ?? pool[0]
    turn++
    if (color !== undefined) {
      give(slots[next] ?? 0, color)
    }
  }
  return {
    colors: colors.flatMap((color) => (color === undefined ? [] : [color])),
    targets
  }
}

export const matchingObjects = <C extends string>(colors: ReadonlyArray<C>, target: C): ReadonlyArray<number> =>
  colors.flatMap((color, index) => (color === target ? [index] : []))

export const isMatch = <C extends string>(colors: ReadonlyArray<C>, index: number, target: C): boolean =>
  colors[index] === target

export const objectsLeft = <C extends string>(
  colors: ReadonlyArray<C>,
  found: ReadonlyArray<number>,
  target: C
): ReadonlyArray<number> => matchingObjects(colors, target).filter((index) => !found.includes(index))

export const isRoundDone = <C extends string>(
  colors: ReadonlyArray<C>,
  found: ReadonlyArray<number>,
  target: C
): boolean => objectsLeft(colors, found, target).length === 0

export const toddlerSpot = (index: number, count: number, wide: boolean): HuntPoint => {
  const columns = wide ? Math.ceil(count / 2) : 2
  const rows = Math.ceil(count / columns)
  const column = index % columns
  const row = Math.floor(index / columns)
  const shift = row % 2 === 1 ? 0.08 : -0.08
  return {
    x: (column + 0.5) / columns + (wide ? 0 : shift / columns),
    y: (row + 0.5) / rows + (wide ? shift / rows : 0)
  }
}

export const toddlerTilt = (index: number, tilt: number): number => (index % 2 === 0 ? -tilt : tilt)

export const hintAfterMiss = (
  misses: number,
  left: ReadonlyArray<number>,
  hint: number | null,
  after: number
): number | null => (misses >= after ? (left[0] ?? hint) : hint)
