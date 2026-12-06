import { AppConfig } from "../config.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.mandala

export const RingKinds = ["wedges", "petals", "dots", "scallops"] as const
export type RingKind = (typeof RingKinds)[number]

export interface MandalaLevel {
  readonly folds: number
  readonly rings: number
}

export interface MandalaArea {
  readonly ring: number
  readonly copies: ReadonlyArray<string>
}

export interface Mandala {
  readonly folds: number
  readonly kinds: ReadonlyArray<RingKind>
  readonly areas: ReadonlyArray<MandalaArea>
}

export const mandalaLevel = (level: number): MandalaLevel => levelAt(Config.levels, level)

const round = (value: number): string => String(Math.round(value * 100) / 100)

const at = (radius: number, angle: number): string =>
  `${round(radius * Math.sin(angle))} ${round(-radius * Math.cos(angle))}`

const circle = (radius: number, angle = 0, distance = 0): string => {
  const cx = distance * Math.sin(angle)
  const cy = -distance * Math.cos(angle)
  return `M${round(cx - radius)} ${round(cy)}a${round(radius)} ${round(radius)} 0 1 0 ${round(radius * 2)} 0a${round(radius)} ${round(radius)} 0 1 0 ${round(-radius * 2)} 0z`
}

const ring = (inner: number, outer: number): string => `${circle(outer)} ${circle(inner)}`

const wedge = (inner: number, outer: number, from: number, to: number): string =>
  `M${at(inner, from)}L${at(outer, from)}A${round(outer)} ${round(outer)} 0 0 1 ${at(outer, to)}L${at(inner, to)}A${round(inner)} ${round(inner)} 0 0 0 ${at(inner, from)}z`

const petal = (inner: number, outer: number, angle: number, half: number): string => {
  const span = outer - inner
  const base = inner + span * 0.06
  const tip = outer - span * 0.06
  const low = inner + span * 0.35
  const high = inner + span * 0.85
  return `M${at(base, angle)}C${at(low, angle - half)} ${at(high, angle - half * 0.7)} ${at(tip, angle)}C${at(high, angle + half * 0.7)} ${at(low, angle + half)} ${at(base, angle)}z`
}

const scallop = (inner: number, outer: number, angle: number, half: number): string => {
  const base = inner + 0.4
  const lift = inner + ((outer - inner) * 0.94) / 0.75
  return `M${at(base, angle - half)}C${at(lift, angle - half)} ${at(lift, angle + half)} ${at(base, angle + half)}A${round(base)} ${round(base)} 0 0 0 ${at(base, angle - half)}z`
}

const dotRadius = (inner: number, outer: number, folds: number): number =>
  Math.min((outer - inner) * 0.34, ((inner + outer) / 2) * Math.sin(Math.PI / folds) * 0.75)

const turns = (folds: number, offset = 0): ReadonlyArray<number> =>
  Array.from({ length: folds }, (_, index) => ((index + offset) * 2 * Math.PI) / folds)

const ringAreas = (kind: RingKind, ringIndex: number, inner: number, outer: number, folds: number) => {
  const step = (2 * Math.PI) / folds
  const ground = { ring: ringIndex, copies: [ring(inner, outer)] }
  switch (kind) {
    case "wedges":
      return [
        { ring: ringIndex, copies: turns(folds).map((angle) => wedge(inner, outer, angle, angle + step / 2)) },
        { ring: ringIndex, copies: turns(folds, 0.5).map((angle) => wedge(inner, outer, angle, angle + step / 2)) }
      ]
    case "petals":
      return [ground, { ring: ringIndex, copies: turns(folds).map((angle) => petal(inner, outer, angle, step * 0.4)) }]
    case "dots":
      return [
        ground,
        {
          ring: ringIndex,
          copies: turns(folds, 0.5).map((angle) => circle(dotRadius(inner, outer, folds), angle, (inner + outer) / 2))
        }
      ]
    case "scallops":
      return [
        ground,
        { ring: ringIndex, copies: turns(folds).map((angle) => scallop(inner, outer, angle, step * 0.45)) }
      ]
  }
}

const fits = (kind: RingKind, inner: number, outer: number, folds: number): boolean =>
  kind !== "dots" || dotRadius(inner, outer, folds) >= 5

export const makeMandala = (level: number, seed: number): Mandala => {
  const spec = mandalaLevel(level)
  const random = seededRandom(seed)
  const thickness = (Config.radius - Config.centerRadius) / spec.rings
  const kinds: Array<RingKind> = []
  const areas: Array<MandalaArea> = [{ ring: -1, copies: [circle(Config.centerRadius)] }]
  for (let index = 0; index < spec.rings; index++) {
    const inner = Config.centerRadius + thickness * index
    const outer = inner + thickness
    const previous = kinds[index - 1]
    const kind =
      shuffle(RingKinds, random).find(
        (candidate) => candidate !== previous && fits(candidate, inner, outer, spec.folds)
      ) ?? "wedges"
    kinds.push(kind)
    areas.push(...ringAreas(kind, index, inner, outer, spec.folds))
  }
  return { folds: spec.folds, kinds, areas }
}

export const fillsFor = (mandala: Mandala, fills: ReadonlyArray<string | null>): ReadonlyArray<string | null> =>
  mandala.areas.map((_, index) => fills[index] ?? null)

export const paintArea = (
  mandala: Mandala,
  fills: ReadonlyArray<string | null>,
  area: number,
  color: string
): ReadonlyArray<string | null> => fillsFor(mandala, fills).map((fill, index) => (index === area ? color : fill))

export const filledCount = (fills: ReadonlyArray<string | null>): number => fills.filter((fill) => fill !== null).length

export const isMandalaDone = (fills: ReadonlyArray<string | null>): boolean =>
  fills.length > 0 && fills.every((fill) => fill !== null)

export const mandalaSvg = (
  mandala: Mandala,
  inkOf: (area: number) => string,
  outline: string,
  backdrop: string,
  size: number
): string => {
  const shapes = mandala.areas
    .flatMap((area, index) =>
      area.copies.map(
        (d) =>
          `<path d="${d}" fill="${inkOf(index)}" fill-rule="evenodd" stroke="${outline}" stroke-width="1.6" stroke-linejoin="round"/>`
      )
    )
    .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-100 -100 200 200"><rect x="-100" y="-100" width="200" height="200" fill="${backdrop}"/>${shapes}</svg>`
}
