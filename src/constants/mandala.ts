import type { HexColor } from "../domain/coloring.ts"

export const MandalaColorIds = [
  "rose",
  "coral",
  "tangerine",
  "gold",
  "lime",
  "mint",
  "teal",
  "sky",
  "indigo",
  "grape"
] as const
export type MandalaColor = (typeof MandalaColorIds)[number]

export const MandalaInks: Readonly<Record<MandalaColor, HexColor>> = {
  rose: "#FF5C8A",
  coral: "#FF8A65",
  tangerine: "#FB8C00",
  gold: "#FFC83D",
  lime: "#AED581",
  mint: "#3CC8A0",
  teal: "#00897B",
  sky: "#3AA8F0",
  indigo: "#3949AB",
  grape: "#8E5CE6"
}

export const MandalaPaper = { blank: "#FFFFFF", backdrop: "#FFF8E1" } as const
