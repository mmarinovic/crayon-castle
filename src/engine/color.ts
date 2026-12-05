import { clamp } from "./geometry.ts"
import type { HexColor, Ink, Rgb, Rgba } from "../domain/coloring.ts"

export const TRANSPARENT: Rgba = { r: 0, g: 0, b: 0, a: 0 }

export const asHexColor = (value: string): HexColor | null =>
  /^#[0-9a-f]{6}$/i.test(value) ? `#${value.slice(1).toLowerCase()}` : null

export const hexToRgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1, 7), 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

const hexByte = (channel: number): string =>
  Math.round(clamp(channel, 0, 255))
    .toString(16)
    .padStart(2, "0")

export const rgbToHex = ({ r, g, b }: Rgb): HexColor => `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`

export const hexToRgba = (hex: string): Rgba => {
  if (asHexColor(hex) === null) {
    throw new Error(`Expected a #rrggbb colour, got "${hex}"`)
  }
  return { ...hexToRgb(hex), a: 255 }
}

export const inkToRgba = (ink: Ink): Rgba => (ink === "eraser" ? TRANSPARENT : hexToRgba(ink))

export const shadeHex = (hex: string, amount: number): string => {
  const clean = hex.replace("#", "")
  const color = asHexColor(
    `#${clean.length === 3 ? clean.replaceAll(/./g, (digit) => digit + digit) : clean.slice(0, 6)}`
  )
  if (color === null) {
    return hex
  }
  const target = amount >= 0 ? 255 : 0
  const share = Math.min(1, Math.abs(amount))
  const toward = (part: number): number => part + (target - part) * share
  const { r, g, b } = hexToRgb(color)
  return rgbToHex({ r: toward(r), g: toward(g), b: toward(b) })
}
