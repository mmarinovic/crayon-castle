import type { SquigglePlayer } from "../engine/squiggle-together.ts"
import { BrandGrape, BrandPink, Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const SquigglePaper = "#ffffff"

export const SquiggleCaption = { fill: "#fff4cc", ink: Ink } as const

export const CastleSquiggleInk = Ink

export const PlayerTokens: Readonly<Record<SquigglePlayer, { readonly ink: HexColor; readonly soft: HexColor }>> = {
  star: { ink: BrandGrape, soft: "#ede4ff" },
  heart: { ink: BrandPink, soft: "#ffe1ea" }
}
