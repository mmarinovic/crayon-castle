import type { HexColor } from "../domain/coloring.ts"
import { Crayons } from "./palette.ts"
import type { CrayonId } from "./palette.ts"

export const ColorWordIds = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "brown",
  "black",
  "gray"
] as const satisfies ReadonlyArray<CrayonId>
export type ColorWord = (typeof ColorWordIds)[number]

export const LetterColorIds = [
  ...ColorWordIds,
  "gold",
  "teal",
  "navy",
  "lavender",
  "peach",
  "coral"
] as const satisfies ReadonlyArray<CrayonId>
export type LetterColor = (typeof LetterColorIds)[number]

const FallbackInk: HexColor = "#9E9E9E"

export const namedInk = (id: CrayonId): HexColor => Crayons.find((crayon) => crayon.id === id)?.ink ?? FallbackInk
