import type { BasicColor } from "./basic-colors.ts"

export const HideCoverIds = ["bush", "rock", "crate", "stump"] as const
export type HideCover = (typeof HideCoverIds)[number]

export const HideBackdropIds = ["meadow", "beach", "snow"] as const
export type HideBackdrop = (typeof HideBackdropIds)[number]

export const CritterColors: ReadonlyArray<BasicColor> = ["orange", "pink", "purple", "blue", "yellow", "red", "green"]

export interface HideSceneShape {
  readonly width: number
  readonly height: number
  readonly horizon: number
  readonly perRow: number
}

export const TallHideScene: HideSceneShape = {
  width: 100,
  height: 140,
  horizon: 38,
  perRow: 3
}

export const HideScene = {
  width: 160,
  height: 100,
  horizon: 40,
  perRow: 5,
  spotSize: 34,
  coverHeight: 0.8,
  critterWidth: 0.6,
  critterHeight: 0.95
} as const

export const CoverTops: Readonly<Record<HideCover, number>> = {
  bush: 0.12,
  rock: 0.2,
  crate: 0.22,
  stump: 0.2
}

export const Backdrops: Readonly<
  Record<HideBackdrop, { readonly sky: string; readonly far: string; readonly ground: string }>
> = {
  meadow: { sky: "#BDE6FF", far: "#86C96E", ground: "#A5DB86" },
  beach: { sky: "#BDE6FF", far: "#6EC1F0", ground: "#F6DFA0" },
  snow: { sky: "#D6E6FF", far: "#E9F1FF", ground: "#FFFFFF" }
}

export const HideTrims = {
  sun: "#FFD54F",
  cloud: "#FFFFFF",
  bush: "#43A047",
  bushLight: "#66BB6A",
  rock: "#A7B0BC",
  rockLight: "#C9D0DA",
  crate: "#C98F52",
  crateDark: "#8A5A2E",
  stump: "#A1724E",
  stumpTop: "#E0B588",
  eye: "#FFFFFF",
  cheek: "#FF8FA8"
} as const
