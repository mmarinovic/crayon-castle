import { AppConfig } from "../config.ts"
import { NightPartIds, PartDefaults, PhaseCrayons, PhaseDecoys } from "../constants/day-and-night.ts"
import type { DayNightCrayon, NightPart, Phase } from "../constants/day-and-night.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.dayAndNight

export interface DayNightLevel {
  readonly parts: number
  readonly crayons: number
  readonly decoys: number
}

export interface DayNightRound {
  readonly parts: ReadonlyArray<NightPart>
  readonly crayons: Readonly<Record<Phase, ReadonlyArray<DayNightCrayon>>>
}

export interface PartFill {
  readonly part: string
  readonly crayon: string
}

export const dayNightLevel = (level: number): DayNightLevel => levelAt(Config.levels, level)

const boxFor = (phase: Phase, spec: DayNightLevel, seed: number): ReadonlyArray<DayNightCrayon> => {
  const random = seededRandom(seed)
  const own = shuffle(PhaseCrayons[phase], random).slice(0, spec.crayons)
  const decoys = shuffle(PhaseDecoys[phase], random).slice(0, spec.decoys)
  return shuffle([...own, ...decoys], random)
}

export const makeDayNight = (level: number, seed: number): DayNightRound => {
  const spec = dayNightLevel(level)
  return {
    parts: NightPartIds.slice(0, spec.parts),
    crayons: { day: boxFor("day", spec, seed), night: boxFor("night", spec, seed * 7 + 13) }
  }
}

export const fitsPhase = (phase: Phase, crayon: string): boolean => PhaseCrayons[phase].some((own) => own === crayon)

export const paintPart = (fills: ReadonlyArray<PartFill>, part: string, crayon: string): ReadonlyArray<PartFill> => [
  ...fills.filter((fill) => fill.part !== part),
  { part, crayon }
]

export const isOpenPart = (round: DayNightRound, part: string): boolean => round.parts.some((open) => open === part)

export const crayonOf = (
  round: DayNightRound,
  phase: Phase,
  fills: ReadonlyArray<PartFill>,
  part: NightPart
): DayNightCrayon | null => {
  if (!isOpenPart(round, part)) {
    return PartDefaults[phase][part]
  }
  const painted = fills.find((fill) => fill.part === part)?.crayon
  return PhaseCrayons[phase].find((own) => own === painted) ?? null
}

export const isPhaseDone = (round: DayNightRound, fills: ReadonlyArray<PartFill>): boolean =>
  round.parts.every((part) => fills.some((fill) => fill.part === part))
