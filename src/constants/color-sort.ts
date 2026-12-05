export const SortHueIds = ["red", "blue", "yellow", "green", "orange", "purple"] as const
export type SortHue = (typeof SortHueIds)[number]

export const SortHues: Readonly<Record<SortHue, string>> = {
  red: "#E53935",
  blue: "#1E88E5",
  yellow: "#FDD835",
  green: "#43A047",
  orange: "#FB8C00",
  purple: "#8E24AA"
}

export const SortShadeIds = ["light", "middle", "dark"] as const
export type SortShade = (typeof SortShadeIds)[number]

export const ShadeWhite = "#FFFFFF"
export const ShadeBlack = "#000000"

export const ShadeMix: Readonly<Record<SortShade, { readonly toward: string; readonly amount: number }>> = {
  light: { toward: ShadeWhite, amount: 0.62 },
  middle: { toward: ShadeWhite, amount: 0 },
  dark: { toward: ShadeBlack, amount: 0.5 }
}

export const ToyKindIds = ["ball", "star", "heart", "block", "drop"] as const
export type ToyKind = (typeof ToyKindIds)[number]

export const BasketWeave = "#C68A4E"
export const BasketRim = "#8D5A2B"
export const ToyShine = "#FFFFFF"
export const SortGray = "#8C8C8C"
