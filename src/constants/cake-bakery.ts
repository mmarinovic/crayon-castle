import type { HexColor } from "../domain/coloring.ts"
import { BrandGrape, BrandMint, BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"
export const FlavorIds = ["strawberry", "chocolate", "lemon", "mint", "blueberry", "vanilla"] as const
export type Flavor = (typeof FlavorIds)[number]

export const FlavorInks: Readonly<Record<Flavor, HexColor>> = {
  strawberry: "#F48FB1",
  chocolate: "#8D5A3B",
  lemon: "#FFE066",
  mint: "#8EDDB8",
  blueberry: "#8C9CF0",
  vanilla: "#FFF1D0"
}

export const CakeTrims = {
  plate: "#FFFFFF",
  plateRim: "#D8E8FF",
  icing: "#FFFFFF",
  wick: Ink,
  flame: "#FFB300",
  flameCore: "#FFF4CC",
  candles: [BrandPink, BrandSky, BrandMint, BrandGrape, BrandSun],
  paper: "#FFF8E1"
} as const

export const MaxCandles = 12
