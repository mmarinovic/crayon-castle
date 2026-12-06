import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { PipePaints } from "../constants/paint-pipes.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.paintPipes

export type PipeKind = "straight" | "bend"
export type Side = number

export interface PipeLevel {
  readonly columns: number
  readonly rows: number
  readonly bends: number
  readonly colors: number
}

export interface PipeTile {
  readonly kind: PipeKind
  readonly turn: number
  readonly solved: number | null
}

export interface PipeLine {
  readonly color: BasicColor
  readonly from: number
  readonly to: number
}

export interface PipeRound {
  readonly columns: number
  readonly rows: number
  readonly tiles: ReadonlyArray<PipeTile>
  readonly lines: ReadonlyArray<PipeLine>
}

interface PipeGoal {
  readonly kind: PipeKind
  readonly turn: number
}

interface LaidLine {
  readonly from: number
  readonly to: number
  readonly pairs: ReadonlyMap<number, readonly [Side, Side]>
}

export interface PipeFlow {
  readonly cells: ReadonlyArray<ReadonlyArray<number>>
  readonly connected: ReadonlyArray<boolean>
}

const North: Side = 0
const East: Side = 1
const South: Side = 2
const West: Side = 3

export const pipeLevel = (level: number): PipeLevel => levelAt(Config.levels, level)

const side = (value: number): Side => ((value % 4) + 4) % 4

export const openings = (kind: PipeKind, turn: number): readonly [Side, Side] =>
  kind === "straight" ? [side(West + turn), side(East + turn)] : [side(North + turn), side(East + turn)]

const opposite = (from: Side): Side => side(from + 2)

const solvedTurn = (pair: readonly [Side, Side]): PipeGoal => {
  const kind: PipeKind = opposite(pair[0]) === pair[1] ? "straight" : "bend"
  const turn = [0, 1, 2, 3].find((candidate) => {
    const [a, b] = openings(kind, candidate)
    return (a === pair[0] && b === pair[1]) || (a === pair[1] && b === pair[0])
  })
  return { kind, turn: turn ?? 0 }
}

const neededTaps = (tile: PipeTile, turn: number): number => {
  if (tile.solved === null) {
    return 0
  }
  const cycle = tile.kind === "straight" ? 2 : 4
  return (((tile.solved - turn) % cycle) + cycle) % cycle
}

const layLine = (columns: number, top: number, bottom: number, bends: number, random: () => number): LaidLine => {
  const pairs = new Map<number, readonly [Side, Side]>()
  const from = randomInt(random, top, bottom)
  let row = from
  for (let column = 0; column < columns; column++) {
    const turns = bottom > top && random() < bends
    const choices = Array.from({ length: bottom - top + 1 }, (_, index) => top + index).filter((other) => other !== row)
    const exit = turns ? (choices[randomInt(random, 0, choices.length - 1)] ?? row) : row
    if (exit === row) {
      pairs.set(row * columns + column, [West, East])
    } else {
      const step = exit > row ? 1 : -1
      const down: Side = step > 0 ? South : North
      pairs.set(row * columns + column, [West, down])
      for (let middle = row + step; middle !== exit; middle += step) {
        pairs.set(middle * columns + column, [North, South])
      }
      pairs.set(exit * columns + column, [opposite(down), East])
    }
    row = exit
  }
  return { from, to: row, pairs }
}

export const makePipeRound = (level: number, seed: number): PipeRound => {
  const spec = pipeLevel(level)
  const random = seededRandom(seed)
  const colors = shuffle(PipePaints, random)
  const band = Math.floor(spec.rows / spec.colors)
  const laid = Array.from({ length: spec.colors }, (_, index) => {
    const top = index * band
    const bottom = index === spec.colors - 1 ? spec.rows - 1 : top + band - 1
    return { color: colors[index] ?? "blue", ...layLine(spec.columns, top, bottom, spec.bends, random) }
  })
  const path = new Map(laid.flatMap((line) => [...line.pairs]))
  const tiles = Array.from({ length: spec.columns * spec.rows }, (_, cell): PipeTile => {
    const pair = path.get(cell)
    const scrambled = randomInt(random, 0, 3)
    if (pair === undefined) {
      return { kind: random() < 0.5 ? "straight" : "bend", turn: scrambled, solved: null }
    }
    const goal = solvedTurn(pair)
    return { kind: goal.kind, turn: scrambled, solved: goal.turn }
  })
  const untouched = tiles.every((tile) => neededTaps(tile, tile.turn) === 0)
  const first = tiles.findIndex((tile) => tile.solved !== null)
  const fixed = untouched
    ? tiles.map((tile, cell) => (cell === first ? { ...tile, turn: tile.turn + 1 } : tile))
    : tiles
  const lines = laid.map(({ color, from, to }) => ({ color, from, to }))
  return { columns: spec.columns, rows: spec.rows, tiles: fixed, lines }
}

export const turnOf = (round: PipeRound, taps: ReadonlyArray<number>, cell: number): number =>
  (round.tiles[cell]?.turn ?? 0) + taps.filter((tapped) => tapped === cell).length

export const minimumTaps = (round: PipeRound): number =>
  round.tiles.reduce((sum, tile) => sum + neededTaps(tile, tile.turn), 0)

export const traceFlow = (round: PipeRound, taps: ReadonlyArray<number>): PipeFlow => {
  const traced = round.lines.map((line) => {
    const cells: Array<number> = []
    let row = line.from
    let column = 0
    let entering: Side = West
    while (column >= 0 && column < round.columns && row >= 0 && row < round.rows) {
      const cell = row * round.columns + column
      const tile = round.tiles[cell]
      if (tile === undefined || cells.includes(cell)) {
        return { cells, connected: false }
      }
      const [a, b] = openings(tile.kind, turnOf(round, taps, cell))
      if (a !== entering && b !== entering) {
        return { cells, connected: false }
      }
      cells.push(cell)
      const leaving = a === entering ? b : a
      if (leaving === East && column === round.columns - 1) {
        return { cells, connected: row === line.to }
      }
      column += leaving === East ? 1 : leaving === West ? -1 : 0
      row += leaving === South ? 1 : leaving === North ? -1 : 0
      entering = opposite(leaving)
    }
    return { cells, connected: false }
  })
  return { cells: traced.map((line) => line.cells), connected: traced.map((line) => line.connected) }
}

export const isFlowing = (round: PipeRound, taps: ReadonlyArray<number>): boolean =>
  traceFlow(round, taps).connected.every(Boolean)

export const extraTaps = (round: PipeRound, taps: ReadonlyArray<number>): number =>
  Math.max(0, taps.length - minimumTaps(round))

export const solvingTaps = (round: PipeRound): ReadonlyArray<number> =>
  round.tiles.flatMap((tile, cell) => Array.from({ length: neededTaps(tile, tile.turn) }, () => cell))
