import { BrandPink, BrandSun, Ink } from "./brand.ts"

export const SplatterPaper = {
  sheet: "#fffefa",
  grain: "rgba(140, 115, 80, 0.06)",
  shade: "rgba(90, 70, 40, 0.05)"
} as const

export const SplatterBrush = {
  handle: "#c98b4f",
  handleEdge: Ink,
  ferrule: "#c7cbd6",
  aim: "rgba(42, 35, 80, 0.5)",
  ring: "rgba(42, 35, 80, 0.3)"
} as const

export const SplatterIcon = { handle: "#c98b4f", ferrule: "#c7cbd6", spark: BrandSun, blob: BrandPink } as const
