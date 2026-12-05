import { clamp } from "./geometry.ts"
import { hexToRgb, rgbToHex } from "./color.ts"
import type { HexColor } from "../domain/coloring.ts"
export interface Oklab {
  readonly l: number
  readonly a: number
  readonly b: number
}

export type LinearRgb = readonly [number, number, number]

export const toLinear = (channel: number): number =>
  channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)

const fromLinear = (channel: number): number =>
  channel <= 0.0031308 ? channel * 12.92 : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055

export const linearOf = (hex: string): LinearRgb => {
  const { r, g, b } = hexToRgb(hex)
  return [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)]
}

export const hexOfLinear = ([r, g, b]: LinearRgb): HexColor =>
  rgbToHex({ r: fromLinear(r) * 255, g: fromLinear(g) * 255, b: fromLinear(b) * 255 })

const linearToOklab = ([r, g, b]: LinearRgb): Oklab => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  }
}

export const oklabToLinear = (color: Oklab): LinearRgb => {
  const l = Math.pow(color.l + 0.3963377774 * color.a + 0.2158037573 * color.b, 3)
  const m = Math.pow(color.l - 0.1055613458 * color.a - 0.0638541728 * color.b, 3)
  const s = Math.pow(color.l - 0.0894841775 * color.a - 1.291485548 * color.b, 3)
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ]
}

export const toOklab = (hex: string): Oklab => linearToOklab(linearOf(hex))

export const fromOklab = (color: Oklab): HexColor => hexOfLinear(oklabToLinear(color))

export const oklabDistance = (from: string, to: string): number => {
  const one = toOklab(from)
  const two = toOklab(to)
  return Math.hypot(one.l - two.l, one.a - two.a, one.b - two.b)
}

export const lerpOklab = (from: Oklab, to: Oklab, t: number): Oklab => ({
  l: from.l + (to.l - from.l) * t,
  a: from.a + (to.a - from.a) * t,
  b: from.b + (to.b - from.b) * t
})

export const mixOklab = (from: string, to: string, amount: number): HexColor =>
  fromOklab(lerpOklab(toOklab(from), toOklab(to), clamp(amount, 0, 1)))
