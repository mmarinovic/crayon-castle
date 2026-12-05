import { hexToRgb, rgbToHex } from "./color.ts"
export type PigmentId = "red" | "yellow" | "blue" | "white" | "black"

export interface Drops {
  readonly red: number
  readonly yellow: number
  readonly blue: number
  readonly white: number
  readonly black: number
}

export interface PaintCornerColors {
  readonly white: string
  readonly red: string
  readonly yellow: string
  readonly blue: string
  readonly orange: string
  readonly purple: string
  readonly green: string
  readonly brown: string
  readonly black: string
}

type UnitRgb = readonly [number, number, number]

export const NoDrops: Drops = { red: 0, yellow: 0, blue: 0, white: 0, black: 0 }

const toRgb = (hex: string): UnitRgb => {
  const { r, g, b } = hexToRgb(hex)
  return [r / 255, g / 255, b / 255]
}

const toHex = ([r, g, b]: UnitRgb): string => rgbToHex({ r: r * 255, g: g * 255, b: b * 255 })

const lerp = (from: UnitRgb, to: UnitRgb, amount: number): UnitRgb => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount
]

const rybToRgb = (red: number, yellow: number, blue: number, corners: PaintCornerColors): UnitRgb => {
  const c = {
    white: toRgb(corners.white),
    red: toRgb(corners.red),
    yellow: toRgb(corners.yellow),
    blue: toRgb(corners.blue),
    orange: toRgb(corners.orange),
    purple: toRgb(corners.purple),
    green: toRgb(corners.green),
    brown: toRgb(corners.brown)
  }
  const noBlue = lerp(lerp(c.white, c.red, red), lerp(c.yellow, c.orange, red), yellow)
  const withBlue = lerp(lerp(c.blue, c.purple, red), lerp(c.green, c.brown, red), yellow)
  return lerp(noBlue, withBlue, blue)
}

export const dropCount = (drops: Drops): number => drops.red + drops.yellow + drops.blue + drops.white + drops.black

export const addDrop = (drops: Drops, pigment: PigmentId, limit: number): Drops =>
  dropCount(drops) >= limit ? drops : { ...drops, [pigment]: drops[pigment] + 1 }

export const mixPaint = (drops: Drops, corners: PaintCornerColors): string | null => {
  const total = dropCount(drops)
  if (total === 0) {
    return null
  }
  const white = toRgb(corners.white)
  const black = toRgb(corners.black)
  const colored = drops.red + drops.yellow + drops.blue
  if (colored === 0) {
    return toHex(lerp(white, black, drops.black / total))
  }
  const strongest = Math.max(drops.red, drops.yellow, drops.blue)
  const hue = rybToRgb(drops.red / strongest, drops.yellow / strongest, drops.blue / strongest, corners)
  const lightened = lerp(hue, white, drops.white / total)
  return toHex(lerp(lightened, black, drops.black / total))
}

export const colorDistance = (from: string, to: string): number => {
  const [r1, g1, b1] = toRgb(from)
  const [r2, g2, b2] = toRgb(to)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) / Math.sqrt(3)
}

const Pigments: ReadonlyArray<PigmentId> = ["red", "yellow", "blue", "white", "black"]

export type NextStep = PigmentId | "empty"

export interface HintSearch {
  readonly limit: number
  readonly lookahead: number
  readonly matchDistance: number
}

const additions = (budget: number): ReadonlyArray<Drops> => {
  const found: Array<Drops> = []
  const walk = (index: number, current: Drops, left: number): void => {
    const pigment = Pigments[index]
    if (pigment === undefined) {
      found.push(current)
      return
    }
    for (let count = 0; count <= left; count++) {
      walk(index + 1, { ...current, [pigment]: count }, left - count)
    }
  }
  walk(0, NoDrops, budget)
  return found
}

const plus = (drops: Drops, extra: Drops): Drops => ({
  red: drops.red + extra.red,
  yellow: drops.yellow + extra.yellow,
  blue: drops.blue + extra.blue,
  white: drops.white + extra.white,
  black: drops.black + extra.black
})

export const nextStep = (drops: Drops, target: string, corners: PaintCornerColors, search: HintSearch): NextStep => {
  const budget = Math.min(search.lookahead, search.limit - dropCount(drops))
  let best: { readonly extra: Drops; readonly size: number; readonly distance: number } | null = null
  for (const extra of additions(budget)) {
    const size = dropCount(extra)
    if (size === 0) {
      continue
    }
    const distance = colorDistance(mixPaint(plus(drops, extra), corners) ?? corners.white, target)
    if (
      distance < search.matchDistance &&
      (best === null || size < best.size || (size === best.size && distance < best.distance))
    ) {
      best = { extra, size, distance }
    }
  }
  if (best === null) {
    return "empty"
  }
  const extra = best.extra
  return Pigments.reduce((most, pigment) => (extra[pigment] > extra[most] ? pigment : most))
}
