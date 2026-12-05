import { BrandSun } from "./brand.ts"

export const ShadePaintColors = { white: "#FFFFFF", black: "#26262E" } as const

export const ShadeHues = [
  { id: "red", color: "#E53935" },
  { id: "orange", color: "#FB8C00" },
  { id: "yellow", color: "#FDD835" },
  { id: "green", color: "#43A047" },
  { id: "teal", color: "#26A69A" },
  { id: "blue", color: "#1E88E5" },
  { id: "purple", color: "#8E24AA" },
  { id: "pink", color: "#F06292" }
] as const

export type ShadeHueId = (typeof ShadeHues)[number]["id"]

export const ShadeHueIds: ReadonlyArray<ShadeHueId> = ShadeHues.map((hue) => hue.id)

export const OrderHueIds: ReadonlyArray<ShadeHueId> = ["red", "green", "teal", "blue", "purple", "pink"]

export const shadeHueColor = (id: ShadeHueId): string => ShadeHues.find((hue) => hue.id === id)?.color ?? "#E53935"

export const MatchRounds: ReadonlyArray<{
  readonly hue: ShadeHueId
  readonly white: number
  readonly black: number
}> = [
  { hue: "red", white: 1, black: 0 },
  { hue: "blue", white: 0, black: 1 },
  { hue: "green", white: 3, black: 0 },
  { hue: "purple", white: 0, black: 2 },
  { hue: "orange", white: 2, black: 0 },
  { hue: "teal", white: 0, black: 3 }
]

export const LightDarkScene = {
  light: "#FFF4CC",
  dark: "#3B3470",
  shelf: "#D7A574",
  glass: "#FFFFFF",
  sun: BrandSun
} as const
