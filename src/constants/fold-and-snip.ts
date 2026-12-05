import { dollCut, punchCut } from "../engine/fold-and-snip.ts"
import type { Cut, Fold } from "../engine/fold-and-snip.ts"
import { Crayons } from "./palette.ts"
import type { CrayonId } from "./palette.ts"
import { BrandPink, BrandSun, Ink } from "./brand.ts"

const PaperCrayons = ["pink", "sky-blue", "yellow", "mint", "lavender", "orange", "red", "teal"] as const

export interface PaperColor {
  readonly id: CrayonId | "white"
  readonly paper: string
}

export const WhitePaper = "#fdfcf7"

export const PaperColors: ReadonlyArray<PaperColor> = [
  { id: "white", paper: WhitePaper },
  ...PaperCrayons.flatMap((id) => {
    const crayon = Crayons.find((candidate) => candidate.id === id)
    return crayon === undefined ? [] : [{ id, paper: crayon.ink }]
  })
]

export const SnipColors = {
  mat: "#2f7a68",
  matLine: "rgba(255, 255, 255, 0.16)",
  matPrint: "#ffffff",
  fold: "rgba(42, 35, 80, 0.55)",
  crease: "rgba(42, 35, 80, 0.12)",
  shade: "rgba(42, 35, 80, 0.28)",
  shadow: "rgba(10, 20, 30, 0.28)",
  stroke: Ink,
  blade: "#dfe7ee",
  bladeEdge: "#8a98a6",
  handle: BrandPink,
  handleDark: "#c63a64",
  rivet: BrandSun,
  maskKeep: "#ffffff",
  maskCut: "#000000",
  printWhite: "#d9e2ec"
} as const

export const FoldExamples: Record<Fold, ReadonlyArray<Cut>> = {
  half: [
    punchCut("heart", { x: 0.5, y: 0.42 }, 0.36),
    punchCut("circle", { x: 0.18, y: 0.2 }, 0.12),
    punchCut("star", { x: 0.2, y: 0.74 }, 0.16)
  ],
  quarter: [
    punchCut("circle", { x: 0.5, y: 0.5 }, 0.3),
    punchCut("heart", { x: 0.2, y: 0.2 }, 0.18),
    punchCut("triangle", { x: 0.5, y: 0.08 }, 0.16),
    punchCut("triangle", { x: 0.06, y: 0.48 }, 0.14)
  ],
  snowflake: [
    punchCut("star", { x: 0.5, y: 0.1 }, 0.18),
    punchCut("circle", { x: 0.5, y: 0.3 }, 0.1),
    punchCut("heart", { x: 0.5, y: 0.44 }, 0.08),
    punchCut("triangle", { x: 0.39, y: 0.18 }, 0.08)
  ],
  accordion: [dollCut()]
}
