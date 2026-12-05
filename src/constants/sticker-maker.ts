import { Crayons } from "./palette.ts"

export const StickerOutline = { r: 255, g: 255, b: 255 } as const

export const StickerShadowColor = "rgba(42, 35, 80, 0.35)"

export const StickerSheetBackground = "#ffffff"

export const StickerMakerCrayons = Crayons.filter((crayon) => crayon.neon !== true)
