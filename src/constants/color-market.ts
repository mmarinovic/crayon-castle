import type { MarketColor } from "../engine/color-market.ts"
import type { HuntShape } from "./color-hunt.ts"
import { BrandPink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const MarketColors: ReadonlyArray<MarketColor> = [
  { id: "red", hex: "#E53935", kind: "core", starter: true },
  { id: "blue", hex: "#2F6FE0", kind: "core", starter: true },
  { id: "yellow", hex: "#FFD52E", kind: "core", starter: true },
  { id: "green", hex: "#3DBB5C", kind: "core", starter: true },
  { id: "orange", hex: "#FF8A1F", kind: "core" },
  { id: "purple", hex: "#9150E0", kind: "core" },
  { id: "pink", hex: "#FF7EB6", kind: "core" },
  { id: "brown", hex: "#8B5A35", kind: "core" },
  { id: "lightBlue", hex: "#9CCBFF", kind: "light", family: "blue" },
  { id: "darkBlue", hex: "#163B8C", kind: "dark", family: "blue" },
  { id: "lightGreen", hex: "#A8E6A3", kind: "light", family: "green" },
  { id: "darkGreen", hex: "#1C6631", kind: "dark", family: "green" },
  { id: "lightPurple", hex: "#D3B8FA", kind: "light", family: "purple" },
  { id: "darkPurple", hex: "#4B2180", kind: "dark", family: "purple" },
  { id: "lightPink", hex: "#FFC8DE", kind: "light", family: "pink" },
  { id: "darkPink", hex: "#C2185B", kind: "dark", family: "pink" },
  { id: "turquoise", hex: "#1DB9B0", kind: "between", parents: ["blue", "green"] },
  { id: "lime", hex: "#A9D72C", kind: "between", parents: ["green", "yellow"] },
  { id: "amber", hex: "#FFAD14", kind: "between", parents: ["yellow", "orange"] },
  { id: "magenta", hex: "#D6339B", kind: "between", parents: ["purple", "pink"] },
  { id: "violet", hex: "#6658F0", kind: "between", parents: ["blue", "purple"] },
  { id: "crimson", hex: "#B3122E", kind: "fine" },
  { id: "vermilion", hex: "#F2481C", kind: "fine" },
  { id: "coral", hex: "#FF7F6E", kind: "fine" },
  { id: "marigold", hex: "#F5B000", kind: "fine" },
  { id: "ochre", hex: "#C98A1F", kind: "fine" },
  { id: "terracotta", hex: "#C4603D", kind: "fine" },
  { id: "emerald", hex: "#0FA36B", kind: "fine" },
  { id: "teal", hex: "#137F89", kind: "fine" },
  { id: "indigo", hex: "#3A2F9E", kind: "fine" },
  { id: "lavender", hex: "#B8A0F0", kind: "fine" },
  { id: "slate", hex: "#687A92", kind: "fine" },
  { id: "olive", hex: "#7E8A28", kind: "fine" },
  { id: "plum", hex: "#7B2D63", kind: "fine" },
  { id: "mint", hex: "#8EE4C1", kind: "fine" }
]

export const marketHex = (id: string): HexColor => MarketColors.find((color) => color.id === id)?.hex ?? "#E53935"

export const marketParents = (id: string): readonly [string, string] | null =>
  MarketColors.find((color) => color.id === id)?.parents ?? null

export const MarketShapes: ReadonlyArray<HuntShape> = [
  "ball",
  "balloon",
  "block",
  "book",
  "car",
  "star",
  "flower",
  "kite",
  "cup",
  "hat",
  "umbrella",
  "bucket",
  "fish",
  "shell",
  "boat",
  "butterfly",
  "sock",
  "teapot",
  "cupcake",
  "lollipop",
  "bird",
  "heart",
  "bowl",
  "crayon"
]

export const MarketDecor = {
  awning: BrandPink,
  awningLight: "#FFFFFF",
  wood: "#C98B52",
  woodDark: "#8A5A2E",
  wall: "#FFF4DC",
  paper: "#FFFDF4",
  pin: "#E53935",
  basket: "#D9A15F",
  basketDark: "#9C6A33"
} as const
