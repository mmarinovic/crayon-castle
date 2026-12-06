import type { NamedShade } from "./named-shades.ts"

export const BubbleTargets: ReadonlyArray<NamedShade> = ["red", "orange", "yellow", "green", "blue", "purple", "pink"]

export const BubbleTrims = {
  water: "#BFE7FF",
  shine: "#FFFFFF"
} as const
