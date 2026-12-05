import type { Ink, InkPalette, PlateSpec, Shape } from "../engine/ink-press.ts"
import { Ink as BrandInk } from "./brand.ts"

export const InkPalettes: InkPalette = {
  paper: "#fffdf6",
  cyan: "#29b6f6",
  magenta: "#ec4fa0",
  yellow: "#ffe53b"
}

export const InkStage = {
  table: "#c98a4b",
  glass: "#f4f9ff",
  glassEdge: "#c9d8f0",
  grid: "#dde8f7",
  paper: "#fffdf6",
  maskEdge: "#b9a77d",
  guide: BrandInk,
  roller: "#3a3166",
  rollerShine: "#6a5fa8"
} as const

export type InkPlate = PlateSpec

export interface InkLevel {
  readonly guides: boolean
  readonly plates: ReadonlyArray<InkPlate>
}

const plate = (
  shape: Shape,
  ink: Ink,
  size: number,
  x: number,
  y: number,
  turn: number,
  extra: { readonly fixed?: boolean; readonly startTurn?: number } = {}
): InkPlate => ({ shape, ink, size, target: { x, y, turn }, ...extra })

export const InkLevels: ReadonlyArray<InkLevel> = [
  {
    guides: true,
    plates: [plate("circle", "yellow", 2, 3, 4, 0, { fixed: true }), plate("circle", "cyan", 2, 5, 4, 0)]
  },
  {
    guides: true,
    plates: [plate("circle", "magenta", 2, 4, 3, 0, { fixed: true }), plate("circle", "yellow", 2, 4, 5, 0)]
  },
  {
    guides: true,
    plates: [plate("square", "cyan", 2, 3, 4, 0), plate("circle", "magenta", 2, 5, 4, 0)]
  },
  {
    guides: true,
    plates: [plate("circle", "yellow", 2.6, 4, 4, 0, { fixed: true }), plate("leaf", "cyan", 2.4, 4, 4, 0)]
  },
  {
    guides: false,
    plates: [plate("triangle", "cyan", 2.6, 4, 3, 0), plate("bar", "yellow", 1.8, 4, 5, 1, { startTurn: 0 })]
  },
  {
    guides: false,
    plates: [
      plate("crescent", "magenta", 2.8, 4, 4, 2, { startTurn: 0 }),
      plate("circle", "yellow", 1.6, 4, 3, 0, { fixed: true })
    ]
  },
  {
    guides: false,
    plates: [
      plate("leaf", "magenta", 2.2, 3, 4, 1, { startTurn: 0 }),
      plate("leaf", "cyan", 2.2, 5, 4, 1, { startTurn: 0 })
    ]
  },
  {
    guides: false,
    plates: [
      plate("bar", "cyan", 2.6, 4, 3, 0),
      plate("bar", "magenta", 2.6, 4, 4, 1, { startTurn: 0 }),
      plate("square", "yellow", 1.6, 4, 5, 0)
    ]
  },
  {
    guides: false,
    plates: [
      plate("circle", "cyan", 2.2, 3, 3, 0),
      plate("circle", "magenta", 2.2, 5, 3, 0),
      plate("circle", "yellow", 2.2, 4, 5, 0)
    ]
  },
  {
    guides: false,
    plates: [
      plate("circle", "cyan", 2.2, 3, 3, 0),
      plate("circle", "magenta", 2.2, 5, 3, 0),
      plate("circle", "yellow", 2.2, 4, 5, 0),
      plate("circle", "paper", 0.9, 4, 4, 0)
    ]
  },
  {
    guides: false,
    plates: [
      plate("triangle", "cyan", 2.6, 4, 3, 2, { startTurn: 0 }),
      plate("triangle", "magenta", 2.6, 4, 5, 0),
      plate("circle", "yellow", 1.6, 4, 4, 0),
      plate("bar", "paper", 1.4, 4, 4, 1, { startTurn: 0 })
    ]
  },
  {
    guides: false,
    plates: [
      plate("crescent", "cyan", 2.8, 4, 3, 2, { startTurn: 0 }),
      plate("leaf", "yellow", 2.2, 4, 5, 1, { startTurn: 0 }),
      plate("square", "magenta", 1.8, 4, 4, 0),
      plate("circle", "paper", 0.8, 4, 4, 0)
    ]
  }
]
