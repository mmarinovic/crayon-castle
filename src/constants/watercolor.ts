import { BrandSky, Ink } from "./brand.ts"

export const WatercolorPaper = {
  clear: "rgba(255, 255, 255, 0)",
  tooth: "rgba(120, 105, 80, 0.08)",
  speck: "rgba(110, 95, 70, 0.07)",
  wet: { r: 96, g: 130, b: 175 },
  wetAlpha: 0.24
} as const

export const WatercolorIcon = { water: BrandSky, handle: "#c98b4f", line: Ink, shine: "#ffffff" } as const
