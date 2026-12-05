import type { Array as Arr } from "effect"
import { randomInt, shuffle } from "./random.ts"
import type { Random } from "./random.ts"

type LoomKind = "repeat" | "grow" | "translate" | "matrix"
type MatrixRule = "cycle" | "mix"
export type Mix = readonly [string, string, string]

export interface LoomLevelSpec {
  readonly kinds: Arr.NonEmptyReadonlyArray<LoomKind>
  readonly units: Arr.NonEmptyReadonlyArray<string>
  readonly missing: number
  readonly spread: "end" | "any"
  readonly palette: number
  readonly growRows: number
  readonly rules: Arr.NonEmptyReadonlyArray<MatrixRule>
}

export interface LoomPool {
  readonly colors: ReadonlyArray<string>
  readonly mixes: ReadonlyArray<Mix>
}

export interface LoomRound {
  readonly kind: LoomKind
  readonly rows: ReadonlyArray<number>
  readonly answer: ReadonlyArray<string>
  readonly given: ReadonlyArray<boolean>
  readonly reference: ReadonlyArray<string>
  readonly palette: ReadonlyArray<string>
}

const MaxUnit = 4
const Attempts = 80

const pick = <A>(items: Arr.NonEmptyReadonlyArray<A>, random: Random): A =>
  items[randomInt(random, 0, items.length - 1)] ?? items[0]

const unique = <A>(items: ReadonlyArray<A>): Array<A> => [...new Set(items)]

const lettersOf = (unit: string): Array<string> => unique(unit.split(""))

const paint = (unit: string, length: number, colors: Readonly<Record<string, string>>): Array<string> =>
  Array.from({ length }, (_, index) => colors[unit[index % unit.length] ?? ""] ?? "")

const ribbonLength = (unit: string): number => (unit.length >= 4 ? 8 : unit.length === 3 ? 9 : 6)

export const growRibbon = (first: string, second: string, rows: number): Array<string> =>
  Array.from({ length: rows }, (_, row) => [...Array.from({ length: row + 1 }, () => first), second]).flat()

export const isPeriodic = (sequence: ReadonlyArray<string>, maxUnit: number = MaxUnit): boolean => {
  const top = Math.min(maxUnit, Math.floor(sequence.length / 2))
  for (let period = 1; period <= top; period++) {
    if (sequence.every((color, index) => index < period || color === sequence[index - period])) {
      return true
    }
  }
  return false
}

export const isGrowing = (sequence: ReadonlyArray<string>): boolean => {
  const first = sequence[0]
  const second = sequence[1]
  if (first === undefined || second === undefined || first === second) {
    return false
  }
  const rows = Math.ceil(sequence.length / 2)
  const full = growRibbon(first, second, rows)
  return sequence.every((color, index) => color === full[index])
}

export const isIsomorphic = (sequence: ReadonlyArray<string>, reference: ReadonlyArray<string>): boolean => {
  if (sequence.length !== reference.length) {
    return false
  }
  const forward = new Map<string, string>()
  const backward = new Map<string, string>()
  return sequence.every((color, index) => {
    const ref = reference[index] ?? ""
    const seen = forward.get(ref)
    const seenBack = backward.get(color)
    if ((seen !== undefined && seen !== color) || (seenBack !== undefined && seenBack !== ref)) {
      return false
    }
    forward.set(ref, color)
    backward.set(color, ref)
    return true
  })
}

const cell = (grid: ReadonlyArray<string>, row: number, column: number): string => grid[row * 3 + column] ?? ""

const line = (grid: ReadonlyArray<string>, index: number, byRow: boolean): Array<string> =>
  [0, 1, 2].map((other) => (byRow ? cell(grid, index, other) : cell(grid, other, index)))

const allDistinct = (items: ReadonlyArray<string>): boolean => new Set(items).size === items.length

const same = (lines: ReadonlyArray<ReadonlyArray<string>>): boolean =>
  lines.every((item) => item.every((color, index) => color === lines[0]?.[index]))

const flat = (lines: ReadonlyArray<ReadonlyArray<string>>): boolean => lines.every((item) => new Set(item).size === 1)

export const matrixRules = (grid: ReadonlyArray<string>, mixes: ReadonlyArray<Mix>): Array<string> => {
  const rows = [0, 1, 2].map((index) => line(grid, index, true))
  const columns = [0, 1, 2].map((index) => line(grid, index, false))
  const mixed = (lines: ReadonlyArray<ReadonlyArray<string>>) =>
    lines.every(([a, b, c]) =>
      mixes.some(
        ([first, second, result]) => result === c && ((a === first && b === second) || (a === second && b === first))
      )
    )
  const rules: Array<string> = []
  if (rows.every(allDistinct) && columns.every(allDistinct) && new Set(grid).size === 3) {
    rules.push("latin")
  }
  if (flat(rows)) {
    rules.push("rows-flat")
  }
  if (flat(columns)) {
    rules.push("columns-flat")
  }
  if (same(rows)) {
    rules.push("rows-same")
  }
  if (same(columns)) {
    rules.push("columns-same")
  }
  if (mixed(rows)) {
    rules.push("rows-mix")
  }
  if (mixed(columns)) {
    rules.push("columns-mix")
  }
  return rules
}

const fitsPattern = (round: LoomRound, sequence: ReadonlyArray<string>, mixes: ReadonlyArray<Mix>): boolean => {
  switch (round.kind) {
    case "translate":
      return isIsomorphic(sequence, round.reference)
    case "matrix":
      return matrixRules(sequence, mixes).length > 0
    default:
      return isPeriodic(sequence) || isGrowing(sequence)
  }
}

export const missingSlots = (round: LoomRound): Array<number> =>
  round.given.flatMap((shown, index) => (shown ? [] : [index]))

export const countFillings = (round: LoomRound, mixes: ReadonlyArray<Mix>, limit = 2): number => {
  const slots = missingSlots(round)
  const sequence = round.given.map((shown, index) => (shown ? (round.answer[index] ?? "") : ""))
  let count = 0
  const walk = (depth: number): void => {
    if (count >= limit) {
      return
    }
    const slot = slots[depth]
    if (slot === undefined) {
      if (fitsPattern(round, sequence, mixes)) {
        count++
      }
      return
    }
    for (const color of round.palette) {
      sequence[slot] = color
      walk(depth + 1)
    }
    sequence[slot] = ""
  }
  walk(0)
  return count
}

export const hasSingleAnswer = (round: LoomRound, mixes: ReadonlyArray<Mix>): boolean =>
  fitsPattern(round, round.answer, mixes) &&
  missingSlots(round).every((slot) => round.palette.includes(round.answer[slot] ?? "")) &&
  countFillings(round, mixes) === 1

const withExtras = (
  needed: ReadonlyArray<string>,
  size: number,
  preferred: ReadonlyArray<string>,
  pool: ReadonlyArray<string>,
  random: Random
): Array<string> => {
  const chosen = unique(needed)
  for (const color of [...shuffle(preferred, random), ...shuffle(pool, random)]) {
    if (chosen.length >= size) {
      break
    }
    if (!chosen.includes(color)) {
      chosen.push(color)
    }
  }
  return shuffle(chosen, random)
}

const hideSlots = (length: number, missing: ReadonlyArray<number>): Array<boolean> => {
  const hidden = new Set(missing)
  return Array.from({ length }, (_, index) => !hidden.has(index))
}

const pickMissing = (from: number, length: number, count: number, spread: "end" | "any", random: Random) => {
  const take = Math.max(1, Math.min(count, length - from))
  return spread === "end"
    ? Array.from({ length: take }, (_, index) => length - take + index)
    : shuffle(
        Array.from({ length: length - from }, (_, index) => from + index),
        random
      ).slice(0, take)
}

const repeatRound = (spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  const unit = pick(spec.units, random)
  const letters = lettersOf(unit)
  const colors = shuffle(pool.colors, random)
  const names = Object.fromEntries(letters.map((letter, index) => [letter, colors[index] ?? ""]))
  const length = ribbonLength(unit)
  const answer = paint(unit, length, names)
  const missing = pickMissing(unit.length, length, spec.missing, spec.spread, random)
  return {
    kind: "repeat",
    rows: [length],
    answer,
    given: hideSlots(length, missing),
    reference: [],
    palette: withExtras(answer, spec.palette, [], pool.colors, random)
  }
}

const growRound = (spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  const [first = "", second = ""] = shuffle(pool.colors, random)
  const rows = Array.from({ length: spec.growRows }, (_, index) => index + 2)
  const answer = growRibbon(first, second, spec.growRows)
  const last = rows.at(-1) ?? 2
  const missing = pickMissing(answer.length - last, answer.length, spec.missing, "end", random)
  return {
    kind: "grow",
    rows,
    answer,
    given: hideSlots(answer.length, missing),
    reference: [],
    palette: withExtras(answer, spec.palette, [], pool.colors, random)
  }
}

const translateRound = (spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  const unit = pick(spec.units, random)
  const letters = lettersOf(unit)
  const colors = shuffle(pool.colors, random)
  const reference = Object.fromEntries(letters.map((letter, index) => [letter, colors[index] ?? ""]))
  const mine = Object.fromEntries(letters.map((letter, index) => [letter, colors[letters.length + index] ?? ""]))
  const length = unit.length >= 4 ? 8 : 6
  const answer = paint(unit, length, mine)
  const hints = new Set(letters.slice(0, -1).map((letter) => unit.indexOf(letter)))
  return {
    kind: "translate",
    rows: [length],
    answer,
    given: Array.from({ length }, (_, index) => hints.has(index)),
    reference: paint(unit, length, reference),
    palette: shuffle(Object.values(mine), random)
  }
}

const matrixRound = (spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  const rule = pick(spec.rules, random)
  const answer =
    rule === "mix"
      ? shuffle(pool.mixes, random)
          .slice(0, 3)
          .flatMap(([first, second, result]) => (random() < 0.5 ? [first, second, result] : [second, first, result]))
      : (() => {
          const colors = shuffle(pool.colors, random).slice(0, 3)
          const step = random() < 0.5 ? 1 : 2
          return Array.from({ length: 9 }, (_, index) => colors[((index % 3) + step * Math.floor(index / 3)) % 3] ?? "")
        })()
  const missing =
    spec.missing <= 1
      ? [pick([8, 7, 5], random)]
      : shuffle(
          Array.from({ length: 6 }, (_, index) => index + 3),
          random
        ).slice(0, spec.missing)
  const needed = missing.map((slot) => answer[slot] ?? "")
  return {
    kind: "matrix",
    rows: [3, 3, 3],
    answer,
    given: hideSlots(9, missing),
    reference: [],
    palette: withExtras(needed, spec.palette, answer, pool.colors, random)
  }
}

const roundOf = (kind: LoomKind, spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  switch (kind) {
    case "grow":
      return growRound(spec, pool, random)
    case "translate":
      return translateRound(spec, pool, random)
    case "matrix":
      return matrixRound(spec, pool, random)
    default:
      return repeatRound(spec, pool, random)
  }
}

const reveal = (round: LoomRound, mixes: ReadonlyArray<Mix>): LoomRound => {
  const given = [...round.given]
  for (const slot of missingSlots(round).slice(0, -1)) {
    if (hasSingleAnswer({ ...round, given }, mixes)) {
      break
    }
    given[slot] = true
  }
  return { ...round, given }
}

export const generateLoomRound = (spec: LoomLevelSpec, pool: LoomPool, random: Random): LoomRound => {
  const kind = pick(spec.kinds, random)
  let last = roundOf(kind, spec, pool, random)
  for (let attempt = 0; attempt < Attempts; attempt++) {
    if (hasSingleAnswer(last, pool.mixes)) {
      return last
    }
    last = roundOf(kind, spec, pool, random)
  }
  return reveal(last, pool.mixes)
}

export const firstOpen = (round: LoomRound, placed: ReadonlyArray<string | null>, after = -1): number | null => {
  const open = missingSlots(round).filter((slot) => placed[slot] === null || placed[slot] === undefined)
  return open.find((slot) => slot > after) ?? open[0] ?? null
}

export const isWoven = (round: LoomRound, placed: ReadonlyArray<string | null>): boolean =>
  missingSlots(round).every((slot) => placed[slot] === round.answer[slot])

export const shownColor = (round: LoomRound, placed: ReadonlyArray<string | null>, slot: number): string | null =>
  round.given[slot] === true ? (round.answer[slot] ?? null) : (placed[slot] ?? null)

export const rowStarts = (rows: ReadonlyArray<number>): Array<number> => {
  const starts: Array<number> = []
  let total = 0
  for (const length of rows) {
    starts.push(total)
    total += length
  }
  return starts
}
