import type { HexColor } from "../domain/coloring.ts"
export const BellColorIds = ["red", "orange", "yellow", "green", "blue", "purple"] as const
export type BellColor = (typeof BellColorIds)[number]

export interface BellPaint {
  readonly fill: HexColor
  readonly shade: HexColor
  readonly glow: HexColor
  readonly note: number
}

export const BellPaints: Readonly<Record<BellColor, BellPaint>> = {
  red: { fill: "#EE3B3B", shade: "#B71C1C", glow: "#FFB3B3", note: 523.25 },
  orange: { fill: "#FF8A1F", shade: "#C65A00", glow: "#FFD3A6", note: 587.33 },
  yellow: { fill: "#FFD52E", shade: "#E0A800", glow: "#FFF5B8", note: 659.25 },
  green: { fill: "#3DBB5C", shade: "#1F7A3A", glow: "#B8F0C6", note: 783.99 },
  blue: { fill: "#2F80ED", shade: "#1A4FA3", glow: "#B5D6FF", note: 880 },
  purple: { fill: "#9150E0", shade: "#5E2BA3", glow: "#DCC5FB", note: 1046.5 }
}
