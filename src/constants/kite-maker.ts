import type { HexColor } from "../domain/coloring.ts"
import { BrandGrape, BrandMint, BrandPink, BrandSky, BrandSun } from "./brand.ts"

export const KiteShapeIds = ["diamond", "delta", "hexagon"] as const
export type KiteShape = (typeof KiteShapeIds)[number]

export const KitePatternIds = ["plain", "dots", "stripes", "zigzag"] as const
export type KitePattern = (typeof KitePatternIds)[number]

export const KiteColorIds = ["red", "orange", "yellow", "green", "blue", "purple", "pink"] as const
export type KiteColor = (typeof KiteColorIds)[number]

export const KiteInks: Readonly<Record<KiteColor, HexColor>> = {
  red: "#E53935",
  orange: "#FB8C00",
  yellow: "#FDD835",
  green: "#43A047",
  blue: "#1E88E5",
  purple: "#8E24AA",
  pink: "#F06292"
}

export const BowColorIds = ["pink", "sky", "sun", "mint", "grape"] as const
export type BowColor = (typeof BowColorIds)[number]

export const BowInks: Readonly<Record<BowColor, HexColor>> = {
  pink: BrandPink,
  sky: BrandSky,
  sun: BrandSun,
  mint: BrandMint,
  grape: BrandGrape
}

export const KiteTrims = {
  blank: "#FFFFFF",
  spar: "#8D6E63",
  string: "#5D4F7A",
  sky: "#BFE3FF",
  skyLow: "#E8F5FF",
  cloud: "#FFFFFF",
  hill: "#8FD19E",
  hillDark: "#6CBF80",
  sun: "#FFD54F",
  patternInk: "#FFFFFF"
} as const
