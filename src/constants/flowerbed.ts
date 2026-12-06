import type { HexColor } from "../domain/coloring.ts"

export const FlowerColorIds = ["red", "yellow", "purple", "pink", "orange", "blue"] as const
export type FlowerColor = (typeof FlowerColorIds)[number]

export const FlowerInks: Readonly<Record<FlowerColor, HexColor>> = {
  red: "#E53935",
  yellow: "#FDD835",
  purple: "#8E24AA",
  pink: "#F06292",
  orange: "#FB8C00",
  blue: "#1E88E5"
}

export const GardenTrims = {
  stem: "#43A047",
  leaf: "#66BB6A",
  center: "#FFE082",
  centerDot: "#8D6E63",
  soil: "#8D6E63",
  soilDark: "#6D4C41",
  planter: "#E07A4F",
  planterRim: "#C4613A",
  sky: "#DDF1FF",
  card: "#FFF8E1",
  hole: "#5D4037",
  ask: "#FFFFFF"
} as const
