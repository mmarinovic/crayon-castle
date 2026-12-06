import { AppConfig } from "../config.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.maze

export interface MazeLevel {
  readonly columns: number
  readonly rows: number
  readonly loops: number
}

export interface Maze {
  readonly columns: number
  readonly rows: number
  readonly east: ReadonlyArray<boolean>
  readonly south: ReadonlyArray<boolean>
  readonly start: number
  readonly exit: number
}

export interface MazePoint {
  readonly x: number
  readonly y: number
}

export type MazeStep =
  | { readonly _tag: "Moved"; readonly trail: ReadonlyArray<number> }
  | { readonly _tag: "Bumped"; readonly trail: ReadonlyArray<number> }

export const mazeLevel = (level: number): MazeLevel => levelAt(Config.levels, level)

const columnOf = (maze: { readonly columns: number }, cell: number): number => cell % maze.columns

const rowOf = (maze: { readonly columns: number }, cell: number): number => Math.floor(cell / maze.columns)

const neighbours = (columns: number, rows: number, cell: number): ReadonlyArray<number> => {
  const column = cell % columns
  const row = Math.floor(cell / columns)
  return [
    row > 0 ? cell - columns : -1,
    column < columns - 1 ? cell + 1 : -1,
    row < rows - 1 ? cell + columns : -1,
    column > 0 ? cell - 1 : -1
  ].filter((next) => next >= 0)
}

const openWall = (east: Array<boolean>, south: Array<boolean>, columns: number, one: number, other: number) => {
  const low = Math.min(one, other)
  const high = Math.max(one, other)
  if (high - low === 1) {
    east[low] = false
  } else if (high - low === columns) {
    south[low] = false
  }
}

export const isOpen = (maze: Maze, one: number, other: number): boolean => {
  const low = Math.min(one, other)
  const high = Math.max(one, other)
  if (high - low === 1 && rowOf(maze, low) === rowOf(maze, high)) {
    return maze.east[low] === false
  }
  if (high - low === maze.columns) {
    return maze.south[low] === false
  }
  return false
}

export const makeMaze = (level: number, seed: number): Maze => {
  const spec = mazeLevel(level)
  const { columns, rows } = spec
  const random = seededRandom(seed)
  const count = columns * rows
  const east = Array.from({ length: count }, () => true)
  const south = Array.from({ length: count }, () => true)
  const seen = new Set<number>([0])
  const stack = [0]
  while (stack.length > 0) {
    const cell = stack.at(-1) ?? 0
    const fresh = shuffle(
      neighbours(columns, rows, cell).filter((next) => !seen.has(next)),
      random
    )
    const next = fresh[0]
    if (next === undefined) {
      stack.pop()
      continue
    }
    openWall(east, south, columns, cell, next)
    seen.add(next)
    stack.push(next)
  }
  for (let loop = 0; loop < spec.loops; loop++) {
    const cell = randomInt(random, 0, count - 1)
    const closed = neighbours(columns, rows, cell).filter((next) => next > cell)
    const next = shuffle(closed, random)[0]
    if (next !== undefined) {
      openWall(east, south, columns, cell, next)
    }
  }
  const start = randomInt(random, 0, rows - 1) * columns
  const exit = randomInt(random, 0, rows - 1) * columns + columns - 1
  return { columns, rows, east, south, start, exit }
}

export const solveMaze = (maze: Maze): ReadonlyArray<number> => {
  const from = new Map<number, number>([[maze.start, maze.start]])
  const queue = [maze.start]
  while (queue.length > 0) {
    const cell = queue.shift() ?? maze.start
    if (cell === maze.exit) {
      break
    }
    for (const next of neighbours(maze.columns, maze.rows, cell)) {
      if (!from.has(next) && isOpen(maze, cell, next)) {
        from.set(next, cell)
        queue.push(next)
      }
    }
  }
  const path = [maze.exit]
  while ((path[0] ?? maze.start) !== maze.start) {
    path.unshift(from.get(path[0] ?? maze.start) ?? maze.start)
  }
  return path
}

export const cellAt = (maze: Maze, point: MazePoint): number | null => {
  const column = Math.floor(point.x * maze.columns)
  const row = Math.floor(point.y * maze.rows)
  return column < 0 || row < 0 || column >= maze.columns || row >= maze.rows ? null : row * maze.columns + column
}

export const cellCenter = (maze: Maze, cell: number): MazePoint => ({
  x: (columnOf(maze, cell) + 0.5) / maze.columns,
  y: (rowOf(maze, cell) + 0.5) / maze.rows
})

export const trailTip = (maze: Maze, trail: ReadonlyArray<number>): number => trail.at(-1) ?? maze.start

export const pressTrail = (
  maze: Maze,
  trail: ReadonlyArray<number>,
  point: MazePoint
): ReadonlyArray<number> | null => {
  const cell = cellAt(maze, point)
  if (cell === null) {
    return null
  }
  if (trail.length === 0) {
    return cell === maze.start ? [maze.start] : null
  }
  const index = trail.indexOf(cell)
  return index < 0 ? null : trail.slice(0, index + 1)
}

const stepTo = (maze: Maze, trail: ReadonlyArray<number>, cell: number): ReadonlyArray<number> | null => {
  const tip = trailTip(maze, trail)
  if (cell === tip) {
    return trail
  }
  if (trail.length > 1 && trail.at(-2) === cell) {
    return trail.slice(0, -1)
  }
  return isOpen(maze, tip, cell) ? [...trail, cell] : null
}

export const dragTrail = (maze: Maze, trail: ReadonlyArray<number>, from: MazePoint, to: MazePoint): MazeStep => {
  const reach = Math.hypot((to.x - from.x) * maze.columns, (to.y - from.y) * maze.rows)
  const samples = Math.max(1, Math.ceil(reach / Config.sampleStep))
  let current = trail
  for (let sample = 1; sample <= samples; sample++) {
    const t = sample / samples
    const cell = cellAt(maze, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
    if (cell === null) {
      return { _tag: "Bumped", trail: current }
    }
    const next = stepTo(maze, current, cell)
    if (next === null) {
      return { _tag: "Bumped", trail: current }
    }
    current = next
    if (trailTip(maze, current) === maze.exit) {
      return { _tag: "Moved", trail: current }
    }
  }
  return { _tag: "Moved", trail: current }
}

export const isMazeDone = (maze: Maze, trail: ReadonlyArray<number>): boolean =>
  trail.length > 0 && trailTip(maze, trail) === maze.exit

export interface WallLine {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export const mazeWalls = (maze: Maze): ReadonlyArray<WallLine> => {
  const lines: Array<WallLine> = []
  const { columns, rows } = maze
  for (let cell = 0; cell < columns * rows; cell++) {
    const column = columnOf(maze, cell)
    const row = rowOf(maze, cell)
    if (column < columns - 1 && maze.east[cell] === true) {
      lines.push({ x1: column + 1, y1: row, x2: column + 1, y2: row + 1 })
    }
    if (row < rows - 1 && maze.south[cell] === true) {
      lines.push({ x1: column, y1: row + 1, x2: column + 1, y2: row + 1 })
    }
  }
  const startRow = rowOf(maze, maze.start)
  const exitRow = rowOf(maze, maze.exit)
  lines.push({ x1: 0, y1: 0, x2: columns, y2: 0 }, { x1: 0, y1: rows, x2: columns, y2: rows })
  if (startRow > 0) {
    lines.push({ x1: 0, y1: 0, x2: 0, y2: startRow })
  }
  if (startRow < rows - 1) {
    lines.push({ x1: 0, y1: startRow + 1, x2: 0, y2: rows })
  }
  if (exitRow > 0) {
    lines.push({ x1: columns, y1: 0, x2: columns, y2: exitRow })
  }
  if (exitRow < rows - 1) {
    lines.push({ x1: columns, y1: exitRow + 1, x2: columns, y2: rows })
  }
  return lines
}
