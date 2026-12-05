import { AgeBands } from "../domain/age-band.ts"
import type { AgeBand } from "../domain/age-band.ts"
import type { ProgressMark } from "../domain/progress.ts"
import { clamp } from "./geometry.ts"
import { clampLevel, highestLevel, reachedLevels, stepStaircase } from "./staircase.ts"
import type { BandRanges, BandStarts, Move, Outcome, RoundRules, StaircaseRules } from "./staircase.ts"

export type AgeSplit =
  | { readonly by: "start"; readonly starts: BandStarts }
  | { readonly by: "range"; readonly ranges: BandRanges; readonly resume: "bestInBand" | "belowBest" }

export interface Ladder extends StaircaseRules {
  readonly ages: AgeSplit
}

export interface LevelRules extends Ladder, RoundRules {}

export interface LevelSession {
  readonly band: AgeBand | null
  readonly level: number | null
  readonly wins: number
  readonly struggles: number
}

export interface StartedLevelSession extends LevelSession {
  readonly band: AgeBand
  readonly level: number
}

export interface FinishedRound {
  readonly session: StartedLevelSession
  readonly move: Move
}

export const newLevelSession: LevelSession = { band: null, level: null, wins: 0, struggles: 0 }

export const startsAt = (starts: BandStarts): AgeSplit => ({ by: "start", starts })

export const sameStartForEveryAge = (level: number): AgeSplit => startsAt({ "3-4": level, "5-6": level, "7-8": level })

const bandByStart = (level: number, starts: BandStarts): AgeBand =>
  level >= starts["7-8"] ? "7-8" : level >= starts["5-6"] ? "5-6" : "3-4"

const bandByRange = (level: number, ranges: BandRanges): AgeBand =>
  AgeBands.find((band) => level <= ranges[band][1]) ?? "7-8"

const lastBandStartingBy = (level: number, ranges: BandRanges): AgeBand =>
  bandByStart(level, { "3-4": ranges["3-4"][0], "5-6": ranges["5-6"][0], "7-8": ranges["7-8"][0] })

export const bandOfLevel = (level: number, ladder: Ladder): AgeBand =>
  ladder.ages.by === "start" ? bandByStart(level, ladder.ages.starts) : bandByRange(level, ladder.ages.ranges)

const savedBand = (marks: ReadonlyArray<ProgressMark>, ladder: Ladder): AgeBand => {
  const best = highestLevel(marks)
  if (best === null) {
    return "3-4"
  }
  if (ladder.ages.by === "start") {
    return bandByStart(best, ladder.ages.starts)
  }
  return ladder.ages.resume === "bestInBand"
    ? bandByRange(best, ladder.ages.ranges)
    : lastBandStartingBy(best, ladder.ages.ranges)
}

export const ageStartLevel = (band: AgeBand, marks: ReadonlyArray<ProgressMark>, ladder: Ladder): number => {
  if (ladder.ages.by === "start") {
    return clampLevel(ladder.ages.starts[band], ladder)
  }
  const [low, high] = ladder.ages.ranges[band]
  if (ladder.ages.resume === "belowBest") {
    const best = highestLevel(marks)
    return best === null || best <= 0 ? low : clamp(best - 1, low, high)
  }
  const inBand = reachedLevels(marks).filter((level) => level >= low && level <= high)
  return inBand.length === 0 ? low : Math.max(...inBand)
}

const savedLevel = (marks: ReadonlyArray<ProgressMark>, ladder: Ladder): number => {
  if (ladder.ages.by === "start") {
    const best = highestLevel(marks)
    return clampLevel(best ?? ladder.ages.starts["3-4"], ladder)
  }
  return ageStartLevel(savedBand(marks, ladder), marks, ladder)
}

export const sessionLevel = (session: LevelSession, marks: ReadonlyArray<ProgressMark>, ladder: Ladder): number =>
  session.level ?? (session.band === null ? savedLevel(marks, ladder) : ageStartLevel(session.band, marks, ladder))

export const sessionBand = (session: LevelSession, marks: ReadonlyArray<ProgressMark>, ladder: Ladder): AgeBand => {
  if (ladder.ages.by === "start") {
    return bandOfLevel(sessionLevel(session, marks, ladder), ladder)
  }
  return session.band ?? savedBand(marks, ladder)
}

export const startSession = (
  session: LevelSession,
  marks: ReadonlyArray<ProgressMark>,
  ladder: Ladder
): StartedLevelSession => ({
  band: sessionBand(session, marks, ladder),
  level: sessionLevel(session, marks, ladder),
  wins: session.wins,
  struggles: session.struggles
})

export const pickAge = (band: AgeBand, marks: ReadonlyArray<ProgressMark>, ladder: Ladder): StartedLevelSession => ({
  band,
  level: ageStartLevel(band, marks, ladder),
  wins: 0,
  struggles: 0
})

export const finishRound = (
  session: LevelSession,
  marks: ReadonlyArray<ProgressMark>,
  outcome: Outcome,
  ladder: Ladder
): FinishedRound => {
  const started = startSession(session, marks, ladder)
  const { state, move } = stepStaircase(started, outcome, ladder)
  return { session: { ...state, band: started.band }, move }
}
