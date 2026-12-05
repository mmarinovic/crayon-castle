import type { HexColor } from "../domain/coloring.ts"
export const BeadColorIds = ["red", "yellow", "blue", "green", "orange", "purple", "pink"] as const
export type BeadColor = (typeof BeadColorIds)[number]

export interface BeadPaint {
  readonly fill: HexColor
  readonly shade: HexColor
  readonly shine: HexColor
}

export const BeadPaints: Readonly<Record<BeadColor, BeadPaint>> = {
  red: { fill: "#EE3B3B", shade: "#B71C1C", shine: "#FF9A9A" },
  yellow: { fill: "#FFD52E", shade: "#E0A800", shine: "#FFF3A8" },
  blue: { fill: "#2F80ED", shade: "#1A4FA3", shine: "#9CC8FF" },
  green: { fill: "#3DBB5C", shade: "#1F7A3A", shine: "#A6EBB7" },
  orange: { fill: "#FF8A1F", shade: "#C65A00", shine: "#FFC88F" },
  purple: { fill: "#9150E0", shade: "#5E2BA3", shine: "#D2B3FA" },
  pink: { fill: "#FF6FAE", shade: "#C2387A", shine: "#FFC2DD" }
}

export const BeadString = "#8D6E63"
export const BeadGap = "#FFFFFF"
