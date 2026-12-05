import type { BasicColor } from "./basic-colors.ts"
import { Ink } from "./brand.ts"

export const WingAreaIds = ["upper", "lower", "spotTop", "spotBottom", "dotTop", "dotEdge", "dotBottom"] as const
export type WingArea = (typeof WingAreaIds)[number]

export interface WingShape {
  readonly d: string
  readonly on: WingArea | null
}

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

export const WingShapes: Readonly<Record<WingArea, WingShape>> = {
  upper: { d: "M96 74C84 34 56 8 28 12 8 16 4 46 20 62c14 14 46 16 76 12z", on: null },
  lower: { d: "M96 84C72 82 42 90 34 112c-6 18 8 34 28 30 20-4 32-28 34-58z", on: null },
  spotTop: { d: circle(48, 40, 13), on: "upper" },
  spotBottom: { d: circle(60, 116, 11), on: "lower" },
  dotTop: { d: circle(78, 60, 7), on: "upper" },
  dotEdge: { d: circle(24, 40, 6), on: "upper" },
  dotBottom: { d: circle(82, 98, 6), on: "lower" }
}

export const WingColors: ReadonlyArray<BasicColor> = ["red", "orange", "yellow", "green", "blue", "purple", "pink"]

export const ButterflyBody = { body: "#3B2F6B", feeler: Ink, sky: "#E6F7EC" } as const
