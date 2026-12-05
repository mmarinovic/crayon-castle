import { BrandPink } from "./brand.ts"

export const PadPaper = "#ffffff"

export const PadGuide = "rgba(42, 35, 80, 0.22)"

export const RainbowBrush = { saturation: 92, lightness: 55 } as const

export const RainbowSwatch = "conic-gradient(#e53935,#fdd835,#43a047,#1e88e5,#8e24aa,#e53935)"

export const ScratchBackdrops = ["rainbow", "stars", "confetti"] as const
export type ScratchBackdrop = (typeof ScratchBackdrops)[number]

export const ScratchRainbow = ["#ff3b5c", "#ff8a00", "#ffd400", "#3ddc6f", "#00b3ff", "#6a5cff", "#d14bff"] as const

export const ScratchSky = {
  top: "#3b1d8f",
  middle: "#c2389f",
  bottom: "#ff9b4a",
  stars: ["#ffffff", "#fff59d", "#ffe082", "#b3e5fc"],
  moon: "#fff8d6",
  crater: "#f0e2a6"
} as const

export const ScratchConfetti = {
  paper: "#fff8e1",
  pieces: ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#f06292", "#26a69a"]
} as const

export const ScratchCover = { top: "#1d1838", bottom: "#07060f", dots: "rgba(255, 255, 255, 0.10)" } as const

export const ScratchPreviews: Record<ScratchBackdrop, string> = {
  rainbow: `linear-gradient(135deg, ${ScratchRainbow.join(", ")})`,
  stars:
    "radial-gradient(circle at 25% 30%, #fff 0 3px, transparent 4px), radial-gradient(circle at 70% 20%, #fff59d 0 4px, transparent 5px), radial-gradient(circle at 55% 65%, #fff 0 2px, transparent 3px), radial-gradient(circle at 80% 75%, #b3e5fc 0 3px, transparent 4px), radial-gradient(circle at 75% 35%, #fff8d6 0 14px, transparent 15px), linear-gradient(180deg, #3b1d8f, #c2389f 60%, #ff9b4a)",
  confetti:
    "radial-gradient(circle at 20% 25%, #e53935 0 7px, transparent 8px), radial-gradient(circle at 70% 30%, #1e88e5 0 6px, transparent 7px), radial-gradient(circle at 45% 60%, #fdd835 0 8px, transparent 9px), radial-gradient(circle at 80% 75%, #43a047 0 6px, transparent 7px), radial-gradient(circle at 25% 80%, #8e24aa 0 7px, transparent 8px), radial-gradient(circle at 55% 15%, #f06292 0 5px, transparent 6px), #fff8e1"
}
export const PadIconDot = BrandPink
