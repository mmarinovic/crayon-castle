import type { Drops } from "../engine/mix.ts"
import type { PotPigment } from "../engine/rainbow-road.ts"
import { BrandGrape, BrandPink, BrandSun, Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const RoadSquareColors = ["#FF6B6B", "#FFA94D", "#FFD43B", "#69DB7C", "#4DABF7", "#9775FA"] as const

export const RoadPigmentColors: Readonly<Record<PotPigment, HexColor>> = {
  red: "#E53935",
  yellow: "#FDD835",
  blue: "#1E88E5",
  white: "#FFFFFF"
}

export const RoadTokenStarts: ReadonlyArray<Partial<Drops>> = [{ blue: 1 }, { red: 1 }]

export const RoadScene = {
  ink: Ink,
  card: "#FFFFFF",
  number: Ink,
  numberHalo: "#FFFFFF",
  path: "#FFF4CC",
  pathEdge: "#E9D9A6",
  grass: "#DCF3E4",
  sky: "#DDF0FF",
  castleWall: "#ede4ff",
  castleRoof: BrandPink,
  castleDoor: BrandGrape,
  flag: BrandSun,
  glow: BrandSun,
  miss: BrandPink,
  jumpArrow: BrandGrape,
  spinnerHub: "#FFFFFF",
  pip: Ink
} as const
