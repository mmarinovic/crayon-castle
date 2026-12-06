import { AppConfig } from "../config.ts"
import { PlainShadeIds, TwinOf, TwinShadeIds } from "../constants/named-shades.ts"
import type { NamedShade } from "../constants/named-shades.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.colorBingo

export interface BingoLevel {
  readonly size: number
  readonly twins: number
  readonly swatch: boolean
}

export interface BingoCard {
  readonly size: number
  readonly cells: ReadonlyArray<NamedShade>
  readonly swatch: boolean
}

export const bingoLevel = (level: number): BingoLevel => levelAt(Config.levels, level)

export const makeBingoCard = (level: number, seed: number): BingoCard => {
  const spec = bingoLevel(level)
  const random = seededRandom(seed)
  const twins = shuffle(TwinShadeIds, random).slice(0, spec.twins)
  const chosen = [...new Set<NamedShade>([...twins, ...twins.map((twin) => TwinOf[twin])])]
  const plain = shuffle(
    PlainShadeIds.filter((color) => !chosen.includes(color)),
    random
  )
  const spare = shuffle(
    TwinShadeIds.filter((color) => !chosen.includes(color)),
    random
  )
  const cells = shuffle([...chosen, ...plain, ...spare].slice(0, spec.size * spec.size), random)
  return { size: spec.size, cells, swatch: spec.swatch }
}

export const bingoLines = (size: number): ReadonlyArray<ReadonlyArray<number>> => [
  ...Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, column) => row * size + column)),
  ...Array.from({ length: size }, (_, column) => Array.from({ length: size }, (_, row) => row * size + column))
]

export const winningLine = (card: BingoCard, marked: ReadonlyArray<number>): ReadonlyArray<number> | null =>
  bingoLines(card.size).find((line) => line.every((cell) => marked.includes(cell))) ?? null

const pickFrom = (cells: ReadonlyArray<number>, random: () => number): number =>
  cells[randomInt(random, 0, cells.length - 1)] ?? 0

export const calledCell = (card: BingoCard, marked: ReadonlyArray<number>, seed: number): number => {
  const random = seededRandom(seed + (marked.length + 1) * 7919)
  const open = card.cells.flatMap((_, cell) => (marked.includes(cell) ? [] : [cell]))
  const lines = bingoLines(card.size)
    .map((line) => ({ line, done: line.filter((cell) => marked.includes(cell)).length }))
    .filter(({ line, done }) => done < line.length)
  const best = Math.max(...lines.map(({ done }) => done))
  const leaders = lines.filter(({ done }) => done === best)
  const leader = leaders[randomInt(random, 0, leaders.length - 1)]
  if (leader !== undefined && best > 0 && random() < Config.lineBias) {
    return pickFrom(
      leader.line.filter((cell) => !marked.includes(cell)),
      random
    )
  }
  return pickFrom(open, random)
}

export const calledColor = (card: BingoCard, marked: ReadonlyArray<number>, seed: number): NamedShade =>
  card.cells[calledCell(card, marked, seed)] ?? "red"

export const cellFits = (card: BingoCard, marked: ReadonlyArray<number>, seed: number, cell: number): boolean =>
  !marked.includes(cell) && card.cells[cell] === calledColor(card, marked, seed)
