import { BrandGrape, BrandMint, BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"

export const BubblePaper = {
  sheet: "#fffdf8",
  grain: "rgba(150, 120, 80, 0.06)",
  shade: "rgba(90, 70, 40, 0.06)"
} as const

export const BubbleFilm = {
  shine: "rgba(255, 255, 255, 0.95)",
  glow: "rgba(255, 255, 255, 0.2)",
  rim: [BrandPink, BrandSun, BrandMint, BrandSky, BrandGrape, BrandPink],
  rimAlpha: 0.8,
  shadow: "rgba(42, 35, 80, 0.10)"
} as const

export const BubbleIcon = { wand: Ink, film: "#dff3ff", shine: "#ffffff", rim: BrandSky } as const
