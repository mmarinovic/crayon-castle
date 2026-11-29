import type { Ink, Rgba } from "../domain/coloring.ts"

export const TRANSPARENT: Rgba = { r: 0, g: 0, b: 0, a: 0 }

export function hexToRgba(hex: string): Rgba {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) {
    throw new Error(`Expected a #rrggbb colour, got "${hex}"`)
  }
  return { r: Number.parseInt(m[1]!, 16), g: Number.parseInt(m[2]!, 16), b: Number.parseInt(m[3]!, 16), a: 255 }
}

export const inkToRgba = (ink: Ink): Rgba => (ink === "eraser" ? TRANSPARENT : hexToRgba(ink))

export const asHexColor = (value: string): `#${string}` | null =>
  /^#[0-9a-f]{6}$/i.test(value) ? `#${value.slice(1).toLowerCase()}` : null
