import { AppConfig } from "../config.ts"
import { BeadColorIds } from "../constants/bead-patterns.ts"
import type { BeadColor } from "../constants/bead-patterns.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.beadPatterns

export interface BeadLevel {
  readonly unit: string
  readonly blanks: number
  readonly middle: boolean
  readonly spare: number
}

export interface BeadRound {
  readonly unit: string
  readonly beads: ReadonlyArray<BeadColor>
  readonly blanks: ReadonlyArray<number>
  readonly choices: ReadonlyArray<BeadColor>
}

export const beadLevel = (level: number): BeadLevel => levelAt(Config.levels, level)

const lettersOf = (unit: string): ReadonlyArray<string> => [...new Set(unit)]

const blanksFor = (spec: BeadLevel, length: number, random: () => number): ReadonlyArray<number> => {
  const unitLength = spec.unit.length
  if (!spec.middle) {
    return Array.from({ length: spec.blanks }, (_, index) => length - spec.blanks + index)
  }
  const middle = unitLength + randomInt(random, 0, unitLength - 1)
  const tail = Array.from({ length: spec.blanks - 1 }, (_, index) => length - (spec.blanks - 1) + index)
  return [middle, ...tail]
}

export const makeBeadRound = (level: number, seed: number): BeadRound => {
  const spec = beadLevel(level)
  const random = seededRandom(seed)
  const letters = lettersOf(spec.unit)
  const colors = shuffle(BeadColorIds, random)
  const colorOf = new Map(letters.map((letter, index) => [letter, colors[index] ?? "red"]))
  const length = spec.unit.length * Config.repeats
  const beads = Array.from(
    { length },
    (_, index): BeadColor => colorOf.get(spec.unit[index % spec.unit.length] ?? "A") ?? "red"
  )
  const used = letters.map((letter) => colorOf.get(letter) ?? "red")
  const spare = colors.slice(letters.length, letters.length + spec.spare)
  return {
    unit: spec.unit,
    beads,
    blanks: blanksFor(spec, length, random),
    choices: shuffle([...used, ...spare], random)
  }
}

export const nextBlank = (round: BeadRound, filled: number): number | null => round.blanks[filled] ?? null

export const fitsNext = (round: BeadRound, filled: number, color: BeadColor): boolean => {
  const blank = nextBlank(round, filled)
  return blank !== null && round.beads[blank] === color
}

export const isStrung = (round: BeadRound, filled: number): boolean => filled >= round.blanks.length

export const shownBead = (round: BeadRound, filled: number, index: number): BeadColor | null => {
  const at = round.blanks.indexOf(index)
  return at === -1 || at < filled ? (round.beads[index] ?? null) : null
}
