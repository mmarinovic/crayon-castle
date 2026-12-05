import { Array as Arr } from "effect"
import { fromOklab, lerpOklab, toOklab } from "./oklab.ts"
import type { Oklab } from "./oklab.ts"
import type { Random } from "./random.ts"

export type LockPattern = "corners" | "frame" | "dots"

export interface TileHint {
  readonly from: number
  readonly to: number
}

const gradientCorners = (colors: Arr.NonEmptyReadonlyArray<string>): readonly [Oklab, Oklab, Oklab, Oklab] => {
  const labs = Arr.map(colors, toOklab)
  const first = labs[0]
  const second = labs[1] ?? first
  const third = labs[2]
  if (third === undefined) {
    return [first, second, first, second]
  }
  return [first, second, third, labs[3] ?? lerpOklab(second, third, 0.5)]
}

export const gradientGrid = (colors: ReadonlyArray<string>, columns: number, rows: number): ReadonlyArray<string> => {
  if (!Arr.isReadonlyArrayNonEmpty(colors)) {
    return []
  }
  const [topLeft, topRight, bottomLeft, bottomRight] = gradientCorners(colors)
  return Array.from({ length: columns * rows }, (_, index) => {
    const u = columns > 1 ? (index % columns) / (columns - 1) : 0
    const v = rows > 1 ? Math.floor(index / columns) / (rows - 1) : 0
    const top = lerpOklab(topLeft, topRight, u)
    const bottom = lerpOklab(bottomLeft, bottomRight, u)
    return fromOklab(lerpOklab(top, bottom, v))
  })
}

export const lockedPositions = (columns: number, rows: number, pattern: LockPattern): ReadonlyArray<number> =>
  Array.from({ length: columns * rows }, (_, index) => index).filter((index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const edgeColumn = column === 0 || column === columns - 1
    const edgeRow = row === 0 || row === rows - 1
    if (edgeColumn && edgeRow) {
      return true
    }
    if (pattern === "frame") {
      return edgeColumn || edgeRow
    }
    if (pattern === "dots") {
      return column % 2 === 0 && row % 2 === 0
    }
    return false
  })

export const isPlaced = (order: ReadonlyArray<number>, colors: ReadonlyArray<string>, position: number): boolean =>
  colors[order[position] ?? -1] === colors[position]

export const isSolved = (order: ReadonlyArray<number>, colors: ReadonlyArray<string>): boolean =>
  order.every((_, position) => isPlaced(order, colors, position))

export const shuffleTiles = (
  colors: ReadonlyArray<string>,
  locked: ReadonlyArray<number>,
  random: Random
): ReadonlyArray<number> => {
  const order = colors.map((_, index) => index)
  const free = order.filter((index) => !locked.includes(index))
  const tiles = [...free]
  for (let index = tiles.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const here = tiles[index] ?? 0
    tiles[index] = tiles[other] ?? 0
    tiles[other] = here
  }
  free.forEach((position, index) => {
    order[position] = tiles[index] ?? position
  })
  const first = free[0]
  const distinct = free.find((position) => colors[position] !== colors[first ?? -1])
  if (first !== undefined && distinct !== undefined && isSolved(order, colors)) {
    const kept = order[first] ?? first
    order[first] = order[distinct] ?? distinct
    order[distinct] = kept
  }
  return order
}

export const swapTiles = (
  order: ReadonlyArray<number>,
  first: number,
  second: number,
  locked: ReadonlyArray<number>
): ReadonlyArray<number> => {
  const a = order[first]
  const b = order[second]
  if (first === second || a === undefined || b === undefined || locked.includes(first) || locked.includes(second)) {
    return order
  }
  return order.map((tile, position) => (position === first ? b : position === second ? a : tile))
}

export const findHint = (order: ReadonlyArray<number>, colors: ReadonlyArray<string>): TileHint | null => {
  for (let from = 0; from < order.length; from++) {
    if (isPlaced(order, colors, from)) {
      continue
    }
    const color = colors[order[from] ?? -1]
    const to = colors.findIndex((target, position) => target === color && !isPlaced(order, colors, position))
    if (to >= 0) {
      return { from, to }
    }
  }
  return null
}

export interface StepsBoard {
  readonly colors: ReadonlyArray<string>
  readonly columns: number
  readonly rows: number
  readonly locks: LockPattern
}

export interface StepsTiles {
  readonly colors: ReadonlyArray<string>
  readonly locked: ReadonlyArray<number>
}

export const stepsTiles = (board: StepsBoard): StepsTiles => ({
  colors: gradientGrid(board.colors, board.columns, board.rows),
  locked: lockedPositions(board.columns, board.rows, board.locks)
})

export const nextBoardIndex = (stayed: boolean, level: number, index: number, count: number): number =>
  stayed ? (index + 1) % count : level - 1
