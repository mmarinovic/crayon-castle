import type { Array as Arr } from "effect"
import type { QuiltLevelSpec } from "../engine/neighbor-quilt.ts"
import { BrandSun } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export interface QuiltSpool {
  readonly id: string
  readonly ink: HexColor
  readonly shade: HexColor
}

export const QuiltSpools: ReadonlyArray<QuiltSpool> = [
  { id: "red", ink: "#EF5350", shade: "#C62828" },
  { id: "yellow", ink: "#FFD54F", shade: "#F9A825" },
  { id: "blue", ink: "#42A5F5", shade: "#1565C0" },
  { id: "green", ink: "#66BB6A", shade: "#2E7D32" }
]

export const QuiltCloth = {
  linen: "#FFF6E3",
  linenDots: "#EADBB8",
  table: "#F4D9A8",
  tableEdge: "#D9A866",
  stitch: BrandSun,
  clash: "#E53935",
  thread: "#FFB300",
  knot: "#8A5A2B",
  spoolWood: "#D9A866"
} as const

export const QuiltLevels: Arr.NonEmptyReadonlyArray<QuiltLevelSpec> = [
  { columns: 4, rows: 4, patches: 4, minCells: 3, spools: 4, givens: 0, links: 0, needFour: false },
  { columns: 5, rows: 4, patches: 5, minCells: 3, spools: 4, givens: 0, links: 0, needFour: false },
  { columns: 5, rows: 5, patches: 6, minCells: 3, spools: 4, givens: 0, links: 0, needFour: false },
  { columns: 5, rows: 5, patches: 7, minCells: 2, spools: 3, givens: 2, links: 0, needFour: false },
  { columns: 6, rows: 6, patches: 9, minCells: 3, spools: 3, givens: 2, links: 0, needFour: false },
  { columns: 6, rows: 6, patches: 10, minCells: 2, spools: 3, givens: 1, links: 0, needFour: false },
  { columns: 7, rows: 7, patches: 12, minCells: 3, spools: 3, givens: 1, links: 1, needFour: false },
  { columns: 7, rows: 7, patches: 15, minCells: 2, spools: 4, givens: 0, links: 1, needFour: true },
  { columns: 8, rows: 8, patches: 18, minCells: 2, spools: 4, givens: 0, links: 2, needFour: true }
]
