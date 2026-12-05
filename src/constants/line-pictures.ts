import type { HexColor } from "../domain/coloring.ts"
import { BrandMint, BrandPink, BrandSun } from "./brand.ts"
export const LineKindIds = ["ground", "rainbow", "sea", "mountains", "hills", "wind", "sun"] as const
export type LineKind = (typeof LineKindIds)[number]

export const LineScenes: readonly [ReadonlyArray<LineKind>, ...ReadonlyArray<ReadonlyArray<LineKind>>] = [
  ["rainbow", "ground"],
  ["rainbow", "sea"],
  ["mountains", "sea", "ground"],
  ["mountains", "hills", "sea"],
  ["wind", "mountains", "sea"],
  ["sun", "wind", "mountains", "sea"]
]

export const SceneHeight = 0.7

export const LineInks: Readonly<Record<LineKind, HexColor>> = {
  ground: "#8D6E63",
  rainbow: "#E53935",
  sea: "#1E88E5",
  mountains: "#5E35B1",
  hills: "#2E7D32",
  wind: "#26A69A",
  sun: "#FB8C00"
}

export const LineFills = {
  sky: "#EAF6FF",
  ground: "#F6D7A7",
  sea: "#64B5F6",
  mountains: "#9FA8DA",
  snow: "#FFFFFF",
  hills: "#81C784",
  sun: "#FFD54F",
  lane: "#D8E8FF",
  guide: "#7E8CE0",
  pen: BrandPink,
  start: BrandMint,
  arrow: BrandSun
} as const

export const RainbowBands = ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA"] as const
