import type { BasicColor } from "./basic-colors.ts"

export const FishColors: ReadonlyArray<BasicColor> = ["red", "orange", "yellow", "green", "blue", "purple"]

export const PondTrims = {
  water: "#7FCBF5",
  ripple: "#BEE6FF",
  reed: "#43A047",
  lily: "#7CC97A",
  eye: "#FFFFFF",
  anyFish: "#FFFFFF",
  bucket: "#B0BEC5",
  bucketRim: "#78909C"
} as const
