import { BrandPink, BrandSky, Ink } from "./brand.ts"

export const MarblingSets = ["ocean", "sunset", "candy", "forest", "crayons"] as const
export type MarblingSet = (typeof MarblingSets)[number]

export const MarblingColors: Record<Exclude<MarblingSet, "crayons">, ReadonlyArray<string>> = {
  ocean: ["#0b4f8a", "#2a9df4", "#cdeaf7", "#1fb5ac", "#7fd4f5", "#173f73"],
  sunset: ["#ff6b4a", "#ffb347", "#ffdcb8", "#e84a8a", "#ffd56b", "#8a3fa0"],
  candy: ["#ff8fc6", "#a98bff", "#ffe6f3", "#7fdcff", "#ffd1e8", "#ffe27a"],
  forest: ["#2f6b3a", "#9bc53d", "#e2ebc4", "#c0803f", "#5fae6a", "#6b4226"]
}

export const MarblingWater = {
  top: "#e8f6ff",
  bottom: "#cde9fb",
  rim: Ink,
  sheen: "rgba(255, 255, 255, 0.55)"
} as const

export const MarblingPaper = {
  sheet: "#fffaf0",
  edge: "#e8dcc4",
  fibre: "rgba(160, 130, 90, 0.07)",
  shadow: "rgba(42, 35, 80, 0.3)"
} as const

export const MarblingIcon = { drop: BrandSky, shine: "#ffffff", stylus: BrandPink } as const

export const MarblingTool = { ring: "rgba(42, 35, 80, 0.55)", tine: "rgba(42, 35, 80, 0.35)" } as const
