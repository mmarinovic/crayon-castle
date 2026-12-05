import { randomInt } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export type DieFace = "spinner" | "dots" | "numerals"
export type PotPigment = "red" | "yellow" | "blue" | "white"

interface RoadPot {
  readonly square: number
  readonly pigment: PotPigment
}

export interface RoadLevel {
  readonly squares: number
  readonly dice: number
  readonly faces: number
  readonly face: DieFace
  readonly pots: ReadonlyArray<RoadPot>
  readonly jumps: ReadonlyArray<number>
  readonly jumpBy: number
}

export interface RoadCell {
  readonly square: number
  readonly line: number
  readonly slot: number
}

export type TapResult = "hop" | "jump" | "miss"

export type Landing =
  | { readonly kind: "pot"; readonly pigment: PotPigment }
  | { readonly kind: "jump"; readonly to: number }
  | { readonly kind: "none" }

export const castleOf = (level: Pick<RoadLevel, "squares">): number => level.squares + 1

export const rollDice = (level: Pick<RoadLevel, "dice" | "faces">, random: Random): ReadonlyArray<number> =>
  Array.from({ length: Math.max(1, level.dice) }, () => randomInt(random, 1, Math.max(1, level.faces)))

export const sumOf = (roll: ReadonlyArray<number>): number => roll.reduce((total, value) => total + value, 0)

export const destination = (position: number, steps: number, squares: number): number =>
  Math.min(position + Math.max(0, steps), squares + 1)

export const judgeTap = (position: number, target: number, tapped: number): TapResult =>
  target <= position ? "miss" : tapped === position + 1 ? "hop" : tapped === target ? "jump" : "miss"

export const landingAt = (level: RoadLevel, square: number): Landing => {
  if (square < 1 || square > level.squares) {
    return { kind: "none" }
  }
  if (level.jumps.includes(square)) {
    return { kind: "jump", to: Math.min(level.squares, square + level.jumpBy) }
  }
  const pot = level.pots.find((candidate) => candidate.square === square)
  return pot === undefined ? { kind: "none" } : { kind: "pot", pigment: pot.pigment }
}

export const roadCells = (squares: number, perLine: number): ReadonlyArray<RoadCell> =>
  Array.from({ length: squares }, (_, index) => {
    const line = Math.floor(index / perLine)
    const along = index % perLine
    return { square: index + 1, line, slot: line % 2 === 0 ? along : perLine - 1 - along }
  })

export const lineCount = (squares: number, perLine: number): number => Math.max(1, Math.ceil(squares / perLine))

export const castleCell = (squares: number, perLine: number): RoadCell => {
  const line = lineCount(squares, perLine) - 1
  return { square: squares + 1, line, slot: line % 2 === 0 ? perLine : -1 }
}

export const paintRoad = (
  paint: ReadonlyArray<string | null>,
  from: number,
  to: number,
  color: string
): ReadonlyArray<string | null> =>
  paint.map((current, index) => (index + 1 > from && index + 1 <= to ? color : current))

export const spinAngle = (angle: number, value: number, faces: number, turns: number): number => {
  const sector = 360 / Math.max(1, faces)
  const center = (clamp(value, 1, faces) - 0.5) * sector
  const pointing = 360 - center
  const base = Math.ceil(angle / 360) * 360
  return base + turns * 360 + pointing
}

export const winnerOf = (positions: ReadonlyArray<number>, squares: number): number | null => {
  const index = positions.findIndex((position) => position >= squares + 1)
  return index === -1 ? null : index
}

export const nextTurn = (turn: number, players: number): number => (turn + 1) % Math.max(1, players)

export type RoadMode = "duo" | "knight"

export const isHuman = (mode: RoadMode, player: number): boolean => mode === "duo" || player === 0

export const hopsLeft = (position: number, target: number): number => Math.max(0, target - position)

export const guideSquare = (position: number, level: number, missed: boolean, glowUpTo: number): number | null =>
  level <= glowUpTo || missed ? position + 1 : null

export interface DockRules {
  readonly wideAboveLines: number
  readonly tallUpToLines: number
}

export interface DockSides {
  readonly wide: boolean
  readonly tall: boolean
}

export const dockSides = (squares: number, perLine: number, rules: DockRules): DockSides => {
  const lines = lineCount(squares, perLine)
  return { wide: lines > rules.wideAboveLines, tall: lines <= rules.tallUpToLines }
}
