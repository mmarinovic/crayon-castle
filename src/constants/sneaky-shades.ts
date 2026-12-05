import { Ink } from "./brand.ts"

export const TwinFrames: ReadonlyArray<readonly [string, string]> = [
  ["#ffe14d", "#2b2a6b"],
  ["#f7f3ea", "#1f2a33"],
  ["#ff8a3d", "#1f6fd6"],
  ["#ffd1e8", "#3b1f4f"],
  ["#c8f26b", "#5a2a82"]
]

export const CraftFrames: ReadonlyArray<string> = ["#ffffff", "#ffe14d", "#ff8a3d", "#1f6fd6", "#2b2a6b", "#1d1b26"]

export const ShadeColors = {
  ink: Ink,
  hand: "#ffffff",
  tray: "#ece6da",
  frame: "#d9d6cf",
  reveal: "#f6f2ea"
} as const

export const TrickArtColors = {
  mix: ["#7fb3e0", "#86b9e3", "#ffe14d", "#8a8f99"],
  spot: "#f29bb0",
  spotOdd: "#ef8fa6",
  vanish: "#7cc6a4",
  vanishShape: "#86cdaa",
  gray: "#8f8f96",
  paint: "#6fae9a"
} as const
