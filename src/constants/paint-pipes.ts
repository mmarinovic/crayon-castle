import type { BasicColor } from "./basic-colors.ts"

export const PipePaints: ReadonlyArray<BasicColor> = ["red", "blue", "yellow", "green", "purple", "orange"]

export const PipeTrims = {
  empty: "#E3E8F4",
  tile: "#FFFFFF",
  metal: "#B0BEC5",
  metalDark: "#78909C",
  bucket: "#CFD8DC"
} as const
