import { Ink } from "./brand.ts"

export const LanternPaints = ["#FF5252", "#FF9F1C", "#FFD93D", "#4CD07D", "#4FA8FF", "#B57BFF"] as const

export const LanternPaintNames = ["red", "orange", "yellow", "green", "blue", "purple"] as const

export const LanternBellHz = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const

export const LanternScene = {
  skyTop: "#14123A",
  skyMid: "#2E2463",
  skyBottom: "#6B4A96",
  moon: "#FFF4CC",
  star: "#FFF8E1",
  water: "#141238",
  waterLine: "#6A5AB0",
  paper: "#FFF8E1",
  rib: Ink,
  cap: "#3A2E4A",
  ring: "#FFF4CC",
  spark: "#FFE38A",
  hint: "#FFFFFF",
  ink: Ink
} as const
