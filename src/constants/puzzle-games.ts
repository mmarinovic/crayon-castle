import { BrandMint, BrandPink, BrandSun, Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const JigsawColors = {
  table: "#dfe8ff",
  ghostFrame: "#8e97c4",
  outline: Ink,
  placedOutline: "rgba(42, 35, 80, 0.18)",
  shadow: "rgba(42, 35, 80, 0.35)"
} as const

export const MemoryPlayerColors = ["#3aa8f0", "#ff5c8a"] as const

export const DifferenceColors = {
  found: BrandMint,
  hint: BrandSun,
  miss: BrandPink
} as const

export const DifferencePalette: ReadonlyArray<HexColor> = [
  "#E53935",
  "#FB8C00",
  "#FDD835",
  "#43A047",
  "#26A69A",
  "#1E88E5",
  "#3949AB",
  "#8E24AA",
  "#F06292",
  "#8D6E63",
  "#4FC3F7",
  "#9CCC65"
]
