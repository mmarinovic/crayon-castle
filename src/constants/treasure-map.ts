import type { ThingKind } from "../engine/treasure-map.ts"
import { BrandPink, BrandSky, BrandSun } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const GardenColors = {
  grass: "#8fdc8a",
  grassDark: "#7acb78",
  wall: "#cfc6ec",
  wallDark: "#a99fd3",
  roof: BrandPink,
  gate: "#a0673b",
  gateDark: "#6e4423",
  path: "#f4dcab",
  dirt: "#9a6a3e",
  chest: "#c98a3b",
  chestDark: "#8a5520",
  gold: BrandSun,
  footprint: "#6b4a2a",
  parchment: "#fbecc6",
  parchmentDark: "#efd59b",
  parchmentLine: "#d6b06d",
  cross: "#e53935",
  trail: "#e53935",
  glow: BrandSun,
  nope: "#ffffff"
} as const

export const ThingColors = {
  leaf: "#37b56a",
  leafDark: "#23874c",
  leafLight: "#6fd98f",
  trunk: "#8a5a32",
  wood: "#c98a4b",
  woodDark: "#8a5520",
  stone: "#b9b4cc",
  stoneDark: "#8a84a6",
  stoneLight: "#e1def0",
  water: "#4fb7f5",
  wellWater: "#2f5f8a",
  waterLight: "#a9e2ff",
  lily: "#46c06f",
  roof: BrandPink,
  roofDark: "#d63a6b",
  soil: "#a8703f",
  petals: ["#ff5c8a", "#ffc83d", "#8e5ce6", "#ff8a3d", "#ffffff"]
} as const

export const SymbolColors: Readonly<Record<ThingKind, HexColor>> = {
  tree: "#2e9e5b",
  bench: "#a0673b",
  rock: "#8a84a6",
  tower: "#d63a6b",
  flowers: BrandPink,
  fountain: BrandSky,
  pond: BrandSky,
  well: "#615b8c",
  hedge: "#2e9e5b"
}
