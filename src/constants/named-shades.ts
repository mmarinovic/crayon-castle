import type { HexColor } from "../domain/coloring.ts"

export const PlainShadeIds = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "brown",
  "black",
  "white",
  "gray"
] as const

export const TwinShadeIds = ["lightBlue", "darkBlue", "lightGreen", "darkGreen", "darkRed", "lightPurple"] as const

export const NamedShadeIds = [...PlainShadeIds, ...TwinShadeIds] as const
export type NamedShade = (typeof NamedShadeIds)[number]
export type TwinShade = (typeof TwinShadeIds)[number]

export const ShadeInks: Readonly<Record<NamedShade, HexColor>> = {
  red: "#E53935",
  orange: "#FB8C00",
  yellow: "#FDD835",
  green: "#43A047",
  blue: "#1E88E5",
  purple: "#8E24AA",
  pink: "#F06292",
  brown: "#8D6E63",
  black: "#2B2B2B",
  white: "#FFFFFF",
  gray: "#9E9E9E",
  lightBlue: "#90CAF9",
  darkBlue: "#1A237E",
  lightGreen: "#AED581",
  darkGreen: "#1B5E20",
  darkRed: "#8E1B1B",
  lightPurple: "#CE93D8"
}

export const TwinOf: Readonly<Record<TwinShade, NamedShade>> = {
  lightBlue: "blue",
  darkBlue: "blue",
  lightGreen: "green",
  darkGreen: "green",
  darkRed: "red",
  lightPurple: "purple"
}
