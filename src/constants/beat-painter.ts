import { BrandPink, BrandSun, Ink } from "./brand.ts"

export const BeatPaper = { top: "#fffaf0", bottom: "#fff1f6", grain: "rgba(42, 35, 80, 0.035)" } as const

export const BeatGuide = {
  idle: "rgba(255, 255, 255, 0.92)",
  edge: Ink,
  lit: BrandSun,
  accent: BrandPink,
  glow: "rgba(255, 200, 61, 0.45)",
  past: "#d8e8ff"
} as const

export const BeatBloomCenter = "#fff4cc"

export const BeatRing = "rgba(255, 255, 255, 0.85)"

export const BeatScale = [60, 62, 64, 67, 69, 72, 74, 76] as const

export const BeatChords = [
  [48, 55, 64],
  [45, 52, 60],
  [41, 48, 57],
  [43, 50, 59]
] as const

export const BeatMelody = [72, 76, 79, 76, 74, 72, 74, 67, 69, 72, 76, 74, 72, 69, 67, 72] as const
