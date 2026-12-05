import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"

export const ThingKinds = ["tree", "bench", "rock", "tower", "flowers", "fountain", "pond", "well", "hedge"] as const
export type ThingKind = (typeof ThingKinds)[number]

const Relations = ["on", "under", "next", "behind", "left", "right"] as const
type Relation = (typeof Relations)[number]

export type Turn = 0 | 1 | 2 | 3
export type MapStyle = "picture" | "symbol"
type TreasureTask = "find" | "path"

const Holds: Readonly<Record<ThingKind, "on" | "under" | null>> = {
  tree: "under",
  bench: "on",
  rock: "under",
  tower: "on",
  flowers: null,
  fountain: null,
  pond: null,
  well: null,
  hedge: null
}

export interface Garden {
  readonly cols: number
  readonly rows: number
  readonly things: ReadonlyArray<ThingKind | null>
}

export interface Clue {
  readonly relation: Relation
  readonly thing: ThingKind
}

export interface TreasureLevel {
  readonly cols: number
  readonly rows: number
  readonly things: number
  readonly map: MapStyle
  readonly turns: ReadonlyArray<Turn>
  readonly task: TreasureTask
}

export interface TreasureRound {
  readonly garden: Garden
  readonly treasure: number
  readonly clue: Clue
  readonly turn: Turn
  readonly path: ReadonlyArray<number>
}

export interface Cell {
  readonly col: number
  readonly row: number
}

export const cellOf = (garden: Pick<Garden, "cols">, index: number): Cell => ({
  col: index % garden.cols,
  row: Math.floor(index / garden.cols)
})

const indexAt = (garden: Pick<Garden, "cols" | "rows">, col: number, row: number): number | null =>
  col < 0 || row < 0 || col >= garden.cols || row >= garden.rows ? null : row * garden.cols + col

export const gateCol = (garden: Pick<Garden, "cols">): number => Math.floor(garden.cols / 2)

export const gateCell = (garden: Pick<Garden, "cols" | "rows">): number =>
  (garden.rows - 1) * garden.cols + gateCol(garden)

export const neighbors = (garden: Pick<Garden, "cols" | "rows">, index: number): ReadonlyArray<number> => {
  const { col, row } = cellOf(garden, index)
  return [
    indexAt(garden, col, row - 1),
    indexAt(garden, col + 1, row),
    indexAt(garden, col, row + 1),
    indexAt(garden, col - 1, row)
  ].filter((cell): cell is number => cell !== null)
}

const thingAt = (garden: Garden, index: number): ThingKind | null => garden.things[index] ?? null

const findThing = (garden: Garden, thing: ThingKind): number => garden.things.indexOf(thing)

const isOpen = (garden: Garden, index: number): boolean => thingAt(garden, index) === null

export const relationCells = (garden: Garden, clue: Clue): ReadonlyArray<number> => {
  const at = findThing(garden, clue.thing)
  if (at < 0) {
    return []
  }
  const { col, row } = cellOf(garden, at)
  const open = (cell: number | null): ReadonlyArray<number> => (cell !== null && isOpen(garden, cell) ? [cell] : [])
  switch (clue.relation) {
    case "on":
    case "under":
      return Holds[clue.thing] === clue.relation ? [at] : []
    case "next":
      return neighbors(garden, at).filter((cell) => isOpen(garden, cell))
    case "behind":
      return open(indexAt(garden, col, row - 1))
    case "left":
      return open(indexAt(garden, col - 1, row))
    case "right":
      return open(indexAt(garden, col + 1, row))
  }
}

export const cluesFor = (garden: Garden, index: number): ReadonlyArray<Clue> => {
  const here = thingAt(garden, index)
  if (here !== null) {
    const hold = Holds[here]
    return hold === null ? [] : [{ relation: hold, thing: here }]
  }
  return ThingKinds.flatMap((thing) =>
    findThing(garden, thing) < 0
      ? []
      : Relations.flatMap((relation) => {
          const cells = relationCells(garden, { relation, thing })
          return cells.length === 1 && cells[0] === index ? [{ relation, thing }] : []
        })
  )
}

export const canHide = (garden: Garden, index: number): boolean => {
  const here = thingAt(garden, index)
  return here === null || Holds[here] !== null
}

const dealGarden = (level: Pick<TreasureLevel, "cols" | "rows" | "things">, random: Random): Garden => {
  const size = level.cols * level.rows
  const gate = gateCell(level)
  const spots = shuffle(
    Array.from({ length: size }, (_, index) => index).filter((index) => index !== gate),
    random
  ).slice(0, Math.min(level.things, size - 1))
  const kinds = shuffle(ThingKinds, random)
  const things = Array.from({ length: size }, (_, index): ThingKind | null => {
    const slot = spots.indexOf(index)
    return slot < 0 ? null : (kinds[slot % kinds.length] ?? null)
  })
  return { cols: level.cols, rows: level.rows, things }
}

export const manhattan = (garden: Pick<Garden, "cols">, from: number, to: number): number => {
  const a = cellOf(garden, from)
  const b = cellOf(garden, to)
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row)
}

export const pathTo = (
  garden: Pick<Garden, "cols" | "rows">,
  from: number,
  to: number,
  random: Random
): Array<number> => {
  const path = [from]
  let here = cellOf(garden, from)
  const goal = cellOf(garden, to)
  while (here.col !== goal.col || here.row !== goal.row) {
    const moves: Array<Cell> = []
    if (here.col !== goal.col) {
      moves.push({ col: here.col + Math.sign(goal.col - here.col), row: here.row })
    }
    if (here.row !== goal.row) {
      moves.push({ col: here.col, row: here.row + Math.sign(goal.row - here.row) })
    }
    const next = moves[randomInt(random, 0, moves.length - 1)] ?? goal
    here = next
    path.push(here.row * garden.cols + here.col)
  }
  return path
}

const easyFirst = (clues: ReadonlyArray<Clue>, level: TreasureLevel, random: Random): Clue | null => {
  const held = clues.filter((clue) => clue.relation === "on" || clue.relation === "under")
  const pool = level.map === "picture" && level.turns.every((turn) => turn === 0) && held.length > 0 ? held : clues
  return pool[randomInt(random, 0, pool.length - 1)] ?? null
}

export const dealRound = (level: TreasureLevel, random: Random, tries = 40): TreasureRound => {
  const garden = dealGarden(level, random)
  const gate = gateCell(garden)
  const minSteps = level.task === "path" ? 2 : 1
  const spots = garden.things
    .map((_, index) => index)
    .filter(
      (index) =>
        index !== gate &&
        canHide(garden, index) &&
        manhattan(garden, gate, index) >= minSteps &&
        cluesFor(garden, index).length > 0
    )
  if (spots.length === 0 && tries > 0) {
    return dealRound(level, random, tries - 1)
  }
  const treasure = spots[randomInt(random, 0, Math.max(0, spots.length - 1))] ?? 0
  const clue = easyFirst(cluesFor(garden, treasure), level, random) ?? {
    relation: "next",
    thing: garden.things.find((thing): thing is ThingKind => thing !== null) ?? "tree"
  }
  const turn = level.turns[randomInt(random, 0, level.turns.length - 1)] ?? 0
  return { garden, treasure, clue, turn, path: pathTo(garden, gate, treasure, random) }
}

export const turnedSize = (garden: Pick<Garden, "cols" | "rows">, turn: Turn): { cols: number; rows: number } =>
  turn % 2 === 0 ? { cols: garden.cols, rows: garden.rows } : { cols: garden.rows, rows: garden.cols }

export const turnCell = (garden: Pick<Garden, "cols" | "rows">, cell: Cell, turn: Turn): Cell => {
  switch (turn) {
    case 0:
      return cell
    case 1:
      return { col: garden.rows - 1 - cell.row, row: cell.col }
    case 2:
      return { col: garden.cols - 1 - cell.col, row: garden.rows - 1 - cell.row }
    case 3:
      return { col: cell.row, row: garden.cols - 1 - cell.col }
  }
}

export type PathTap = "step" | "arrived" | "walked" | "wrong"

export const pathTap = (path: ReadonlyArray<number>, walked: number, cell: number): PathTap =>
  path[walked] === cell
    ? walked + 1 >= path.length
      ? "arrived"
      : "step"
    : path.slice(0, walked).includes(cell)
      ? "walked"
      : "wrong"

export const canHideAt = (garden: Garden, cell: number): boolean => canHide(garden, cell) && cell !== gateCell(garden)

export const clueAt = (round: TreasureRound, cell: number): Clue | null =>
  cell === round.treasure ? round.clue : (cluesFor(round.garden, cell)[0] ?? null)

export const kindsIn = (garden: Garden): ReadonlyArray<ThingKind> =>
  ThingKinds.filter((kind) => garden.things.includes(kind))

export const landmarkOf = (round: TreasureRound): number => round.garden.things.indexOf(round.clue.thing)

export const addPick = (picks: ReadonlyArray<number>, cell: number): ReadonlyArray<number> =>
  picks.includes(cell) ? picks : [...picks, cell]

export interface Search {
  readonly task: TreasureTask
  readonly walked: number
  readonly mistakes: number
  readonly hints: number
}

export interface HintRules {
  readonly hintAfter: number
  readonly maxHints: number
}

export const hintGlow = (round: TreasureRound, search: Search, rules: HintRules): ReadonlyArray<number> => {
  if (search.task === "path") {
    const next = round.path[search.walked]
    return (search.mistakes >= rules.hintAfter || search.hints >= rules.maxHints) && next !== undefined ? [next] : []
  }
  const landmark = landmarkOf(round)
  return search.hints === 0 || landmark < 0 ? [] : [landmark]
}

export const hintPoint = (round: TreasureRound, search: Search, rules: HintRules): number | null =>
  search.hints < rules.maxHints ? null : search.task === "path" ? (round.path[search.walked] ?? null) : round.treasure
