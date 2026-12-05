import { BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"

export const SpinTable = {
  backdrop: "#efe6ff",
  backdropDots: "rgba(142, 92, 230, 0.12)",
  platter: "#3b3566",
  platterRing: "#4a4380",
  rim: Ink,
  shine: "rgba(255, 255, 255, 0.08)",
  pin: BrandSun,
  shadow: "rgba(42, 35, 80, 0.28)",
  card: "#ffffff",
  cardEdge: Ink,
  motion: "rgba(255, 255, 255, 0.5)"
} as const

export const SpinIcon = { stop: BrandPink, pin: BrandSun, whoosh: BrandSky, card: "#ffffff" } as const

export const SpinPrint = { paper: "#fffaf0", edge: Ink } as const
