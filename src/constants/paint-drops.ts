import type { DropPaint } from "../engine/paint-drops.ts"
import { Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const DropColors: Readonly<Record<DropPaint, HexColor>> = {
  red: "#E53935",
  yellow: "#FDD835",
  blue: "#1E88E5"
}

export const SplatColors: Readonly<Record<DropPaint, HexColor>> = {
  red: "#FFD6D6",
  yellow: "#FFF3B0",
  blue: "#D3E9FF"
}

export const DropScene = {
  ink: Ink,
  frame: "#FFFFFF",
  cell: "#EAF0FF",
  shine: "rgba(255,255,255,0.75)",
  cloud: "#D8E8FF",
  cloudEdge: "#B9CDF2",
  sponge: "#FFE066",
  soaked: "rgba(42,35,80,0.18)"
} as const
