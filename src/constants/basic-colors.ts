import type { HexColor } from "../domain/coloring.ts"

export const BasicColorIds = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "brown"] as const
export type BasicColor = (typeof BasicColorIds)[number]

export const BasicInks: Readonly<Record<BasicColor, HexColor>> = {
  red: "#E53935",
  orange: "#FB8C00",
  yellow: "#FDD835",
  green: "#43A047",
  blue: "#1E88E5",
  purple: "#8E24AA",
  pink: "#F06292",
  brown: "#8D6E63"
}

export const Unpainted = "#EEF1F7"
export const White = "#FFFFFF"
export const Black = "#000000"
export const PaperWhite = White
