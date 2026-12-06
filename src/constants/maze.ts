import { BrandMint, BrandPink, BrandSun, Ink } from "./brand.ts"

export const MazeColors = {
  paper: "#FFFDF5",
  floor: "#EEF6FF",
  wall: Ink,
  start: BrandMint,
  exit: BrandSun,
  bump: BrandPink,
  shine: "#FFFFFF"
} as const

export const MazeTrails = ["#E53935", "#1E88E5", "#8E24AA", "#FB8C00", "#43A047", "#EC407A"] as const
