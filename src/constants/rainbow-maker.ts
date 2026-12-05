import type { BasicColor } from "./basic-colors.ts"
import { BrandSun } from "./brand.ts"

export const RainbowOrder: ReadonlyArray<BasicColor> = ["red", "orange", "yellow", "green", "blue", "purple"]

export const RainbowExtras: ReadonlyArray<BasicColor> = ["pink", "brown"]

export const RainbowSky = {
  cloud: "#FFFFFF",
  sun: BrandSun,
  ray: "#FFB300",
  sky: "#DDF1FF"
} as const
