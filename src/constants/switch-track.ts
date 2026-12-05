import { BrandSun, Ink } from "./brand.ts"

export const TrackPaints = ["#E53935", "#1E88E5", "#FDD835"] as const

export const TrackPaintNames = ["red", "blue", "yellow"] as const

export const TrackShapes = ["star", "circle", "triangle"] as const
export type TrackShape = (typeof TrackShapes)[number]

export const TrackScene = {
  skyTop: "#9ED8FF",
  skyBottom: "#E6F6FF",
  hillFar: "#B8E6C4",
  grass: "#7CCB8E",
  mountain: "#B9A3E8",
  snow: "#FFFFFF",
  tunnel: Ink,
  stone: "#E9DDC4",
  rail: "#7A5A3A",
  sleeper: "#C49A6C",
  wood: "#F2C48D",
  woodDark: "#C98F52",
  wheel: Ink,
  cloud: "#FFFFFF",
  steam: "#FFFFFF",
  totemPole: "#C98F52",
  totemFace: "#FFF8E1",
  ink: Ink,
  glow: BrandSun,
  ban: "#E53935",
  white: "#FFFFFF",
  leaf: "#5BBE76",
  petals: ["#FF8FB1", "#FFFFFF", "#B57BFF", "#FF9F1C"],
  splash: ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA"]
} as const
