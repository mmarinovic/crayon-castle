import { AppConfig } from "../config.ts"
import {
  DayNightInks,
  NightDrawOrder,
  NightPartIds,
  NightPartPaths,
  NightTrims,
  PartDefaults,
  PhaseCrayons,
  PhaseDecoys,
  PhaseIds
} from "../constants/day-and-night.ts"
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

export const sparklePath = (x: number, y: number, r: number): string =>
  `M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}z`

const sceneSvg = (round: DayNightRound, phase: Phase, fills: ReadonlyArray<PartFill>, outline: string): string =>
  NightDrawOrder.map((part) => {
    const crayon = crayonOf(round, phase, fills, part)
    const fill = crayon === null ? NightTrims.unpainted : DayNightInks[crayon]
    const shape = `<path d="${NightPartPaths[phase][part]}" fill="${fill}" stroke="${outline}" stroke-width="3" stroke-linejoin="round"/>`
    const stars =
      part === "sky" && phase === "night"
        ? NightTrims.stars
            .map(
              (spot) =>
                `<path d="${sparklePath(spot.x, spot.y, spot.r)}" fill="${NightTrims.star}" stroke="${outline}" stroke-width="1" stroke-linejoin="round"/>`
            )
            .join("")
        : ""
    const trunk =
      part === "tree"
        ? `<path d="${NightTrims.trunkPath}" fill="${NightTrims.trunk}" stroke="${outline}" stroke-width="3" stroke-linejoin="round"/>`
        : ""
    const knob =
      part === "door"
        ? `<circle cx="${NightTrims.knob.x}" cy="${NightTrims.knob.y}" r="${NightTrims.knob.r}" fill="${outline}"/>`
        : ""
    return shape + stars + trunk + knob
  }).join("")

export const dayNightSvg = (
  round: DayNightRound,
  fills: Readonly<Record<Phase, ReadonlyArray<PartFill>>>,
  outline: string,
  size: number
): string => {
  const scenes = PhaseIds.map(
    (phase, index) => `<g transform="translate(0 ${index * 210})">${sceneSvg(round, phase, fills[phase], outline)}</g>`
  ).join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-60 -10 420 420"><rect x="-60" y="-10" width="420" height="420" fill="${NightTrims.backdrop}"/>${scenes}</svg>`
}
