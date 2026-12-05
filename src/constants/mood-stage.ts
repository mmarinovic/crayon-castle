import type { HexColor } from "../domain/coloring.ts"
export const StageLayers = ["sky", "far", "ground", "glow"] as const
export type StageLayer = (typeof StageLayers)[number]

export type StageColors = Readonly<Record<StageLayer, string>>

export const SceneIds = ["harbor", "mountain", "rooftops", "deepSea"] as const
export type SceneId = (typeof SceneIds)[number]

export const MoodIds = ["happy", "sleepy", "spooky", "calm", "party", "stormy"] as const
export type MoodId = (typeof MoodIds)[number]

export const StagePalette: ReadonlyArray<HexColor> = [
  "#ffd23f",
  "#ff9f1c",
  "#ff5c5c",
  "#ff7eb6",
  "#b07cff",
  "#5b5fe0",
  "#3aa8f0",
  "#7fdbff",
  "#2ec4a6",
  "#7bc950",
  "#2f6b3a",
  "#8a5a3c",
  "#1b1d4d",
  "#3d2c5c",
  "#9aa3b5",
  "#fff4d6"
]

export const StarterPalette: ReadonlyArray<HexColor> = [
  "#ffd23f",
  "#ff9f1c",
  "#ff5c5c",
  "#ff7eb6",
  "#b07cff",
  "#3aa8f0",
  "#2ec4a6",
  "#1b1d4d"
]

export const SceneStarts: Readonly<Record<SceneId, StageColors>> = {
  harbor: { sky: "#9fd8ff", far: "#7bc9a0", ground: "#8a6a52", glow: "#ffd23f" },
  mountain: { sky: "#bfe3ff", far: "#7f8fb8", ground: "#5f9a5a", glow: "#ffd23f" },
  rooftops: { sky: "#ffd9a8", far: "#9b8fc2", ground: "#c4574a", glow: "#ffd23f" },
  deepSea: { sky: "#3aa8f0", far: "#2f6b8a", ground: "#d9b77a", glow: "#7fffd4" }
}

export const StageLight = {
  ink: "#2a2350",
  white: "#ffffff",
  black: "#000000",
  dusk: "#ff7a3d",
  night: "#141238",
  sun: "#ffd54a",
  sunset: "#ff7a3d",
  moon: "#f4f1ff",
  frame: "#2a2350"
} as const

export const MoodFaces: Readonly<Record<MoodId, { readonly face: string; readonly cheek: string }>> = {
  happy: { face: "#ffd23f", cheek: "#ff9fb4" },
  sleepy: { face: "#b7b8f0", cheek: "#d9c8ff" },
  spooky: { face: "#9de07a", cheek: "#6fbf5a" },
  calm: { face: "#9fe3ff", cheek: "#c9f1ff" },
  party: { face: "#ff8fd0", cheek: "#ffc4e6" },
  stormy: { face: "#a9b4c8", cheek: "#c6cfdd" }
}

export const TimeGradient = "linear-gradient(90deg, #9fd8ff, #ffd23f 45%, #ff7a3d 55%, #3d2c5c 75%, #141238)"
