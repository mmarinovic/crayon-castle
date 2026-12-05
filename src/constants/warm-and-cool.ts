import { BrandSun } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const SortItemKinds = ["balloon", "leaf", "fish", "blob", "crayon"] as const
export type SortItemKind = (typeof SortItemKinds)[number]

export const BasicWarmColors: ReadonlyArray<HexColor> = [
  "#E53935",
  "#FB8C00",
  "#FDD835",
  "#FF7043",
  "#FFB300",
  "#D84315",
  "#F06292",
  "#C62828"
]

export const BasicCoolColors: ReadonlyArray<HexColor> = [
  "#1E88E5",
  "#43A047",
  "#8E24AA",
  "#26A69A",
  "#3949AB",
  "#4FC3F7",
  "#00897B",
  "#5E35B1"
]

export const TrickyColors: ReadonlyArray<HexColor> = [
  "#9CCC65",
  "#7CB342",
  "#D81B9C",
  "#E04FB0",
  "#FFCC80",
  "#80DEEA",
  "#B39DDB",
  "#AB47BC",
  "#FFAB91",
  "#4DB6AC"
]

export const SideColors = {
  warmSky: "#FFE3A3",
  warmGlow: "#FFB347",
  warmHill: "#FFC877",
  sun: BrandSun,
  sunRay: "#FF9F1C",
  flame: "#FF7043",
  flameCore: "#FFD54F",
  log: "#8D6E63",
  coolSky: "#D6ECFF",
  coolGlow: "#7FD1FF",
  snow: "#FFFFFF",
  sea: "#4FC3F7",
  seaDeep: "#1E88E5",
  frost: "#FFFFFF",
  basket: "#E2B07A",
  basketEdge: "#8D6E63"
} as const

export const PaintSceneBlank = "#FFFFFF"
