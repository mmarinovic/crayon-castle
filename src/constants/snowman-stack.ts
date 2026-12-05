import type { BasicColor } from "./basic-colors.ts"
import { Ink } from "./brand.ts"

export const ScarfColors: ReadonlyArray<BasicColor> = ["red", "blue", "green", "purple", "orange", "pink"]

export const SnowTrims = {
  snow: "#FFFFFF",
  shade: "#DCEBFA",
  sky: "#CFE6FF",
  ground: "#F4F9FF",
  coal: Ink,
  carrot: "#FB8C00",
  stick: "#8D6E63",
  hat: Ink,
  band: "#E53935"
} as const
