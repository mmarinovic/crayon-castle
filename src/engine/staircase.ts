import type { Array as Arr } from "effect"
import type { AgeBand } from "../domain/age-band.ts"
import type { ProgressMark } from "../domain/progress.ts"
import { clamp } from "./geometry.ts"

export interface Staircase {
  readonly level: number
  readonly wins: number
  readonly struggles: number
}

export type Outcome = "clean" | "okay" | "struggled"

export type Move = "up" | "down" | "stay"

export interface StaircaseStep {
  readonly state: Staircase
  readonly move: Move
}

type AfterOkay = "reset" | "keepWins" | "keepAll"

type AtEdge = "hold" | "count" | "reset"

export interface StaircaseRules {
  readonly minLevel: number
  readonly maxLevel: number
  readonly upAfter: number
  readonly downAfter: number
  readonly afterOkay?: AfterOkay
  readonly atEdge?: AtEdge
}

export interface RoundRules {
  readonly cleanMistakes: number
  readonly struggleMistakes: number
}

export type BandStarts = Readonly<Record<AgeBand, number>>

export interface Effort {
  readonly taps: number
  readonly fewest: number
  readonly hints: number
}

export interface EffortRules {
  readonly spareTaps: number
  readonly struggleTaps: number
}

export type BandRanges = Readonly<Record<AgeBand, readonly [number, number]>>

export const clampLevel = (level: number, rules: Pick<StaircaseRules, "minLevel" | "maxLevel">): number =>
  clamp(Math.round(level), rules.minLevel, rules.maxLevel)

export const judgeRound = (mistakes: number, rules: RoundRules): Outcome =>
  mistakes <= rules.cleanMistakes ? "clean" : mistakes >= rules.struggleMistakes ? "struggled" : "okay"

const counted = (count: number, after: number, edge: AtEdge): number =>
  edge === "hold" ? Math.min(count, after) : edge === "reset" && count >= after ? 0 : count

export const stepStaircase = (state: Staircase, outcome: Outcome, rules: StaircaseRules): StaircaseStep => {
  const edge = rules.atEdge ?? "hold"
  if (outcome === "clean") {
    const wins = state.wins + 1
    return wins >= rules.upAfter && state.level < rules.maxLevel
      ? { state: { level: state.level + 1, wins: 0, struggles: 0 }, move: "up" }
      : { state: { level: state.level, wins: counted(wins, rules.upAfter, edge), struggles: 0 }, move: "stay" }
  }
  if (outcome === "struggled") {
    const struggles = state.struggles + 1
    return struggles >= rules.downAfter && state.level > rules.minLevel
      ? { state: { level: state.level - 1, wins: 0, struggles: 0 }, move: "down" }
      : { state: { level: state.level, wins: 0, struggles: counted(struggles, rules.downAfter, edge) }, move: "stay" }
  }
  const okay = rules.afterOkay ?? "reset"
  return {
    state: {
      level: state.level,
      wins: okay === "reset" ? 0 : state.wins,
      struggles: okay === "keepAll" ? state.struggles : 0
    },
    move: "stay"
  }
}

export const judgeEffort = (effort: Effort, rules: EffortRules): Outcome => {
  const extra = Math.max(0, effort.taps - effort.fewest)
  if (effort.hints >= 2 || extra > Math.max(rules.struggleTaps, effort.fewest * 3)) {
    return "struggled"
  }
  return effort.hints === 0 && extra <= rules.spareTaps ? "clean" : "okay"
}

export const reachedLevels = (marks: ReadonlyArray<ProgressMark>): ReadonlyArray<number> =>
  marks.flatMap((mark) => (mark._tag === "Level" && mark.level > 0 ? [mark.level] : []))

export const highestLevel = (marks: ReadonlyArray<ProgressMark>): number | null => {
  const levels = reachedLevels(marks)
  return levels.length === 0 ? null : Math.max(...levels)
}

export const levelAt = <Levels extends Arr.NonEmptyReadonlyArray<unknown>>(
  levels: Levels,
  level: number
): Levels[number] => levels[clamp(level - 1, 0, levels.length - 1)] ?? levels[0]
