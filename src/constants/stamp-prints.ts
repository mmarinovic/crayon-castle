import { BrandMint, BrandPink, BrandSun, Ink } from "./brand.ts"

export const StampPaper = {
  sheet: "#fffaf1",
  grain: "rgba(150, 115, 70, 0.07)",
  shade: "rgba(100, 70, 30, 0.06)"
} as const

export const StampGhost = { edge: "rgba(42, 35, 80, 0.45)", fill: "rgba(42, 35, 80, 0.05)" } as const

export const StampIcon = { leaf: BrandMint, apple: BrandPink, lemon: BrandSun, shape: "#ffffff", line: Ink } as const
