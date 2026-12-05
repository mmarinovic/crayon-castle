import type { BasicColor } from "./basic-colors.ts"

export const RealThingIds = [
  "strawberry",
  "apple",
  "carrot",
  "pumpkin",
  "banana",
  "sun",
  "leaf",
  "frog",
  "raindrop",
  "whale",
  "grapes",
  "eggplant",
  "pig",
  "acorn"
] as const
export type RealThing = (typeof RealThingIds)[number]

export const RealThingColors: Readonly<Record<RealThing, BasicColor>> = {
  strawberry: "red",
  apple: "red",
  carrot: "orange",
  pumpkin: "orange",
  banana: "yellow",
  sun: "yellow",
  leaf: "green",
  frog: "green",
  raindrop: "blue",
  whale: "blue",
  grapes: "purple",
  eggplant: "purple",
  pig: "pink",
  acorn: "brown"
}

export const ThingTrims = {
  stem: "#6D4122",
  leaf: "#43A047",
  seed: "#FFF3B0",
  eye: "#FFFFFF",
  snout: "#D81B60",
  cap: "#5D4037",
  water: "#9ED8FF"
} as const
