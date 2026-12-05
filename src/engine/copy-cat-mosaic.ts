import { clamp } from "./geometry.ts"
import { randomInt } from "./random.ts"
import type { Random } from "./random.ts"

export const Twists = ["copy", "mirror", "turn", "memory"] as const
export type Twist = (typeof Twists)[number]

export interface CopyLevel {
  readonly size: number
  readonly colors: number
  readonly twist: Twist
  readonly instant: boolean
}

export const Blank = -1

const cellCount = (size: number): number => size * size

export const blankGrid = (size: number): ReadonlyArray<number> => Array.from({ length: cellCount(size) }, () => Blank)

export const mirrorGrid = (grid: ReadonlyArray<number>, size: number): ReadonlyArray<number> =>
  grid.map((_, index) => {
    const row = Math.floor(index / size)
    const column = index % size
    return grid[row * size + (size - 1 - column)] ?? Blank
  })

export const turnGrid = (grid: ReadonlyArray<number>, size: number): ReadonlyArray<number> =>
  grid.map((_, index) => {
    const row = Math.floor(index / size)
    const column = index % size
    return grid[(size - 1 - column) * size + row] ?? Blank
  })

export const targetOf = (design: ReadonlyArray<number>, size: number, twist: Twist): ReadonlyArray<number> =>
  twist === "mirror" ? mirrorGrid(design, size) : twist === "turn" ? turnGrid(design, size) : design

export const sourceCell = (cell: number, size: number, twist: Twist): number => {
  const row = Math.floor(cell / size)
  const column = cell % size
  return twist === "mirror"
    ? row * size + (size - 1 - column)
    : twist === "turn"
      ? (size - 1 - column) * size + row
      : cell
}

const sameGrid = (a: ReadonlyArray<number>, b: ReadonlyArray<number>): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index])

const usesAll = (grid: ReadonlyArray<number>, colors: number): boolean =>
  Array.from({ length: colors }, (_, color) => color).every((color) => grid.includes(color))

const neighbors = (cell: number, size: number): ReadonlyArray<number> => {
  const row = Math.floor(cell / size)
  const column = cell % size
  return [
    row > 0 ? cell - size : -1,
    column > 0 ? cell - 1 : -1,
    row > 0 && column > 0 ? cell - size - 1 : -1,
    row > 0 && column < size - 1 ? cell - size + 1 : -1
  ].filter((other) => other >= 0)
}

const roll = (size: number, colors: number, clump: number, random: Random): ReadonlyArray<number> => {
  const grid: Array<number> = []
  for (let cell = 0; cell < cellCount(size); cell++) {
    const near = neighbors(cell, size)
    const pick = near[randomInt(random, 0, Math.max(0, near.length - 1))]
    grid.push(pick !== undefined && random() < clump ? (grid[pick] ?? 0) : randomInt(random, 0, colors - 1))
  }
  return grid
}

export const fitsTwist = (grid: ReadonlyArray<number>, size: number, colors: number, twist: Twist): boolean =>
  usesAll(grid, Math.min(colors, cellCount(size))) &&
  (twist === "mirror"
    ? !sameGrid(grid, mirrorGrid(grid, size))
    : twist === "turn"
      ? !sameGrid(grid, turnGrid(grid, size))
      : new Set(grid).size > 1)

export const makeDesign = (level: CopyLevel, clump: number, random: Random): ReadonlyArray<number> => {
  for (let attempt = 0; attempt < 60; attempt++) {
    const grid = roll(level.size, level.colors, clump, random)
    if (fitsTwist(grid, level.size, level.colors, level.twist)) {
      return grid
    }
  }
  return Array.from({ length: cellCount(level.size) }, (_, cell) =>
    cell === 0 ? Math.min(1, level.colors - 1) : (cell % level.size) % level.colors
  )
}

export const wrongCells = (target: ReadonlyArray<number>, painted: ReadonlyArray<number>): ReadonlyArray<number> =>
  target.flatMap((color, cell) => (painted[cell] !== Blank && painted[cell] !== color ? [cell] : []))

const blankCells = (painted: ReadonlyArray<number>): ReadonlyArray<number> =>
  painted.flatMap((color, cell) => (color === Blank ? [cell] : []))

export const isFull = (painted: ReadonlyArray<number>): boolean => painted.every((color) => color !== Blank)

export const isSolved = (target: ReadonlyArray<number>, painted: ReadonlyArray<number>): boolean =>
  sameGrid(target, painted)

export const nextHintCell = (target: ReadonlyArray<number>, painted: ReadonlyArray<number>): number | null => {
  const wrong = wrongCells(target, painted)[0]
  if (wrong !== undefined) {
    return wrong
  }
  const blank = blankCells(painted)[0]
  return blank ?? null
}

export const correctCount = (target: ReadonlyArray<number>, painted: ReadonlyArray<number>): number =>
  target.filter((color, cell) => painted[cell] === color).length

export const lookMs = (size: number, base: number, perCell: number): number => base + perCell * cellCount(size)

export interface Painting {
  readonly painted: ReadonlyArray<number>
  readonly solved: boolean
  readonly wrong: ReadonlyArray<number>
  readonly mistakes: number
}

export const paintCell = (
  target: ReadonlyArray<number>,
  painted: ReadonlyArray<number>,
  cell: number,
  color: number,
  instant: boolean,
  fullMistakes: number
): Painting => {
  const next = painted.map((old, index) => (index === cell ? color : old))
  if (isSolved(target, next)) {
    return { painted: next, solved: true, wrong: [], mistakes: 0 }
  }
  if (instant) {
    return target[cell] === color
      ? { painted: next, solved: false, wrong: [], mistakes: 0 }
      : { painted: next, solved: false, wrong: [cell], mistakes: 1 }
  }
  if (isFull(next)) {
    const wrong = wrongCells(target, next)
    return { painted: next, solved: false, wrong, mistakes: Math.min(fullMistakes, wrong.length) }
  }
  return { painted: next, solved: false, wrong: [], mistakes: 0 }
}

interface DesignBoard {
  readonly size: number
  readonly colors: number
}

export const designBoard = (
  level: CopyLevel,
  sizes: { readonly min: number; readonly max: number },
  colors: number
): DesignBoard => ({
  size: clamp(level.size, sizes.min, sizes.max),
  colors: Math.max(colors, level.colors)
})
