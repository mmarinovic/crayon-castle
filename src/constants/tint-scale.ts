import type { Ingredient } from "../engine/tint-scale.ts"
import { PaintCorners } from "./palette.ts"
import { BrandSun, Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const TintPaint: Readonly<Record<Ingredient, HexColor>> = {
  red: PaintCorners.red,
  yellow: PaintCorners.yellow,
  blue: PaintCorners.blue,
  milk: PaintCorners.white
}

export const TintDecor = {
  wall: "#FFF6E3",
  wallGlow: "#FFE7B8",
  wood: "#C98B52",
  woodDark: "#8A5A2E",
  glass: "rgba(255, 255, 255, 0.55)",
  glassEdge: Ink,
  bulb: Ink,
  water: "#F4F8FF",
  glassInside: "#DCE4FA",
  bridge: BrandSun
} as const

export const TintTones = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const

export const TintChord = [523.25, 659.25, 783.99, 1046.5] as const
