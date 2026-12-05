import type { LockPattern } from "../engine/color-steps.ts"
import type { HexColor } from "../domain/coloring.ts"
import { BrandPink } from "./brand.ts"

const StepsLevelIds = [
  "sunrise",
  "lagoon",
  "berries",
  "meadow",
  "candy",
  "jungle",
  "sunset",
  "aurora",
  "rainbow"
] as const
type StepsLevelId = (typeof StepsLevelIds)[number]

export interface StepsLevel {
  readonly id: StepsLevelId
  readonly columns: number
  readonly rows: number
  readonly colors: ReadonlyArray<HexColor>
  readonly locks: LockPattern
}

export const StepsLevels: ReadonlyArray<StepsLevel> = [
  { id: "sunrise", columns: 5, rows: 1, colors: [BrandPink, "#FFD23F"], locks: "corners" },
  { id: "lagoon", columns: 7, rows: 1, colors: ["#2EC4B6", "#5B5BD6"], locks: "corners" },
  { id: "berries", columns: 3, rows: 3, colors: ["#FFB347", "#FF4F79", "#7B61FF"], locks: "corners" },
  { id: "meadow", columns: 4, rows: 4, colors: ["#FFE45C", "#FF7A59", "#43C59E", "#3D7DD8"], locks: "dots" },
  { id: "candy", columns: 4, rows: 4, colors: ["#FFC8DD", "#A0E7E5", "#FF7EB6", "#7A6CF0"], locks: "corners" },
  { id: "jungle", columns: 5, rows: 5, colors: ["#F9F871", "#00C9A7", "#FF9671", "#845EC2"], locks: "frame" },
  { id: "sunset", columns: 5, rows: 6, colors: ["#FFD166", "#EF476F", "#06D6A0", "#3A3A98"], locks: "frame" },
  { id: "aurora", columns: 5, rows: 6, colors: ["#B8F2E6", "#5E60CE", "#FFA69E", "#2D6A4F"], locks: "dots" },
  { id: "rainbow", columns: 5, rows: 6, colors: ["#FF595E", "#FFCA3A", "#1982C4", "#8AC926"], locks: "corners" }
]
