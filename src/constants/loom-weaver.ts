import type { Array as Arr } from "effect"
import type { LoomLevelSpec, LoomPool, Mix } from "../engine/loom-weaver.ts"
import type { HexColor } from "../domain/coloring.ts"

export interface LoomThread {
  readonly id: string
  readonly ink: HexColor
  readonly note: number
}

export const UnknownThreadInk = "#cccccc"

export const LoomThreads: ReadonlyArray<LoomThread> = [
  { id: "red", ink: "#E53935", note: 261.63 },
  { id: "orange", ink: "#FB8C00", note: 293.66 },
  { id: "yellow", ink: "#FDD835", note: 329.63 },
  { id: "green", ink: "#43A047", note: 392 },
  { id: "blue", ink: "#1E88E5", note: 440 },
  { id: "purple", ink: "#8E24AA", note: 523.25 },
  { id: "pink", ink: "#F06292", note: 587.33 },
  { id: "sky-blue", ink: "#4FC3F7", note: 659.25 },
  { id: "teal", ink: "#26A69A", note: 783.99 }
]

const LoomMixes: ReadonlyArray<Mix> = [
  ["red", "yellow", "orange"],
  ["yellow", "blue", "green"],
  ["red", "blue", "purple"]
]

export const LoomPoolColors: LoomPool = {
  colors: ["red", "yellow", "blue", "green", "pink", "purple", "orange", "sky-blue", "teal"],
  mixes: LoomMixes
}

export const LoomWood = {
  frame: "#C98A4B",
  frameDark: "#8A5A2B",
  string: "#F3E3C3",
  cloth: "#FFF4DC",
  empty: "#FBEFD6"
} as const

const ribbon = {
  kinds: ["repeat"],
  units: ["AB"],
  missing: 1,
  spread: "end",
  palette: 2,
  growRows: 3,
  rules: ["cycle"]
} as const satisfies LoomLevelSpec

export const LoomLevels: Arr.NonEmptyReadonlyArray<LoomLevelSpec> = [
  ribbon,
  { ...ribbon, units: ["AB", "AAB", "ABB"], missing: 2, palette: 3 },
  { ...ribbon, units: ["ABC", "AABB", "AAB", "ABB"], missing: 3, spread: "any", palette: 4 },
  { ...ribbon, kinds: ["translate"], units: ["AB", "AAB", "ABB"] },
  {
    ...ribbon,
    kinds: ["translate", "translate", "grow"],
    units: ["ABC", "AABB", "ABBC"],
    missing: 3,
    palette: 3,
    growRows: 4
  },
  { ...ribbon, kinds: ["grow", "translate"], units: ["ABC", "AABC", "ABCC"], missing: 5, palette: 3, growRows: 4 },
  { ...ribbon, kinds: ["matrix"], missing: 1, palette: 3, rules: ["cycle", "mix"] },
  { ...ribbon, kinds: ["matrix"], missing: 2, palette: 4, rules: ["cycle", "mix"] },
  { ...ribbon, kinds: ["matrix"], missing: 3, palette: 4, rules: ["cycle", "mix"] }
]
