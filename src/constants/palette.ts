import type { Finish, HexColor, Ink } from "../domain/coloring.ts"
import type { UiStrings } from "../generated/locales.ts"

export type CrayonId = keyof UiStrings["crayons"]

type SizeId = keyof UiStrings["sizes"]

export interface Crayon {
  readonly ink: Exclude<Ink, "eraser">
  readonly id: CrayonId
  readonly neon?: boolean
}

export const NeonYellow = "#f5ff00"

export const Crayons: ReadonlyArray<Crayon> = [
  { ink: "#E53935", id: "red" },
  { ink: "#FF7043", id: "coral" },
  { ink: "#FB8C00", id: "orange" },
  { ink: "#FFB300", id: "gold" },
  { ink: "#FDD835", id: "yellow" },
  { ink: "#FFF176", id: "lemon" },
  { ink: "#9CCC65", id: "lime" },
  { ink: "#43A047", id: "green" },
  { ink: "#26A69A", id: "teal" },
  { ink: "#A5D6A7", id: "mint" },
  { ink: "#4FC3F7", id: "sky-blue" },
  { ink: "#1E88E5", id: "blue" },
  { ink: "#BBDEFB", id: "baby-blue" },
  { ink: "#3949AB", id: "navy" },
  { ink: "#8E24AA", id: "purple" },
  { ink: "#B39DDB", id: "lavender" },
  { ink: "#F06292", id: "pink" },
  { ink: "#F8BBD0", id: "light-pink" },
  { ink: "#FFCC80", id: "peach" },
  { ink: "#D7A574", id: "tan" },
  { ink: "#8D6E63", id: "brown" },
  { ink: "#5D4037", id: "dark-brown" },
  { ink: "#9E9E9E", id: "gray" },
  { ink: "#263238", id: "black" },
  { ink: "#ff2fb9", id: "neon-pink", neon: true },
  { ink: "#ff6b00", id: "neon-orange", neon: true },
  { ink: NeonYellow, id: "neon-yellow", neon: true },
  { ink: "#39ff14", id: "neon-green", neon: true },
  { ink: "#00e5ff", id: "neon-blue", neon: true },
  { ink: "#bc13fe", id: "neon-purple", neon: true }
]

export interface SizeOption {
  readonly px: number
  readonly id: SizeId
  readonly dot: number
}

export const BrushSizes: ReadonlyArray<SizeOption> = [
  { px: 14, id: "thin-brush", dot: 6 },
  { px: 28, id: "medium-brush", dot: 13 },
  { px: 50, id: "fat-brush", dot: 22 }
]

export const StickerSizes: ReadonlyArray<SizeOption> = [
  { px: 90, id: "small-sticker", dot: 6 },
  { px: 140, id: "medium-sticker", dot: 13 },
  { px: 210, id: "big-sticker", dot: 22 }
]

export const Finishes: ReadonlyArray<Finish> = [
  "plain",
  "rainbow",
  "glitter",
  "stripes",
  "dots",
  "hearts",
  "stars",
  "checks",
  "ombre",
  "neon"
]

export const MaxCustomColors = 6

export const CoverPalette: ReadonlyArray<HexColor> = [
  "#FFB3C7",
  "#9ED8FF",
  "#FFE08A",
  "#A8E6CF",
  "#D7C2FF",
  "#FFC9A3",
  "#B5EAD7"
]

export const FinishesFollowingCrayon: ReadonlyArray<Finish> = [
  "stripes",
  "dots",
  "checks",
  "neon",
  "ombre",
  "hearts",
  "stars",
  "glitter"
]

export const Pigments = [
  { id: "red", color: "#E3282B" },
  { id: "yellow", color: "#FFDB1A" },
  { id: "blue", color: "#265EAD" },
  { id: "white", color: "#FFFFFF" },
  { id: "black", color: "#26262E" }
] as const

export const PaintCorners = {
  white: "#FFFFFF",
  red: "#E3282B",
  yellow: "#FFDB1A",
  blue: "#265EAD",
  orange: "#FF8C14",
  purple: "#802B8C",
  green: "#2EA840",
  brown: "#5E3A1F",
  black: "#26262E"
} as const

export const MaxPaintDrops = 12

export const GalleryMat = "#ffffff"
