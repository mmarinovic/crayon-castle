import type { Block } from "../engine/painted-towers.ts"
import type { HexColor } from "../domain/coloring.ts"

export const BlockColors: Readonly<Record<Block, HexColor>> = {
  red: "#E53935",
  orange: "#FB8C00",
  yellow: "#FDD835",
  green: "#43A047",
  blue: "#1E88E5",
  purple: "#8E24AA"
}

export const TableColors = {
  top: "#F3D9A4",
  rim: "#C98B4E",
  tile: "#FFF4DA",
  shade: "rgba(42, 35, 80, 0.26)",
  sideShade: "rgba(42, 35, 80, 0.14)",
  shine: "rgba(255, 255, 255, 0.28)"
} as const

export const ViewTones = { front: "bg-sun", side: "bg-pink", top: "bg-mint" } as const
