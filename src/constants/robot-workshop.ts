import type { BasicColor } from "./basic-colors.ts"
import type { KidShape } from "./kid-shapes.ts"

export const RobotSlotIds = ["body", "head", "feet", "topper"] as const
export type RobotSlot = (typeof RobotSlotIds)[number]

export const RobotSlotShapes: Readonly<Record<RobotSlot, ReadonlyArray<KidShape>>> = {
  body: ["circle", "square", "triangle", "heart", "diamond"],
  head: ["circle", "square", "triangle", "diamond", "star"],
  feet: ["circle", "square", "triangle", "heart"],
  topper: ["star", "heart", "circle", "triangle", "diamond"]
}

export const RobotPartColors: ReadonlyArray<BasicColor> = ["red", "orange", "yellow", "green", "blue", "purple", "pink"]

export const RobotPlainColors: Readonly<Record<RobotSlot, BasicColor>> = {
  body: "blue",
  head: "orange",
  feet: "purple",
  topper: "yellow"
}

export const RobotTrims = {
  plan: "#2F6FD0",
  planLine: "#FFFFFF",
  metal: "#B0BEC5",
  eye: "#FFFFFF",
  glow: "#FFF176"
} as const
