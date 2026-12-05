import { lattice } from "../engine/shape-mosaic.ts"
import type { MosaicShape } from "../engine/shape-mosaic.ts"
import type { Point } from "../engine/geometry.ts"
import { BrandSun, Ink } from "./brand.ts"

interface DesignPiece {
  readonly shape: MosaicShape
  readonly points: ReadonlyArray<Point>
}

export const DesignNames = [
  "sun",
  "boat",
  "house",
  "tree",
  "rocket",
  "castle",
  "cat",
  "fish",
  "flower",
  "square",
  "kite",
  "mountain",
  "sailboat"
] as const
export type DesignName = (typeof DesignNames)[number]

export interface MosaicDesign {
  readonly name: DesignName
  readonly pieces: ReadonlyArray<DesignPiece>
}

const H = Math.sqrt(3) / 2

const p = (x: number, y: number): Point => ({ x, y })

const tri = (...points: ReadonlyArray<Point>): DesignPiece => ({ shape: "triangle", points })
const sq = (x: number, y: number): DesignPiece => ({
  shape: "square",
  points: [p(x, y), p(x + 1, y), p(x + 1, y + 1), p(x, y + 1)]
})

const hexAround = (cx: number, cy: number): DesignPiece => ({
  shape: "hexagon",
  points: [0, 1, 2, 3, 4, 5].map((k) => p(cx + Math.cos((k * Math.PI) / 3), cy - Math.sin((k * Math.PI) / 3)))
})

const sunV = [lattice(1, 0), lattice(0, 1), lattice(-1, 1), lattice(-1, 0), lattice(0, -1), lattice(1, -1)]
const sunT = [lattice(1, 1), lattice(-1, 2), lattice(-2, 1), lattice(-1, -1), lattice(1, -2), lattice(2, -1)]

const ray = (k: number): DesignPiece => tri(sunV[k] ?? p(0, 0), sunV[(k + 1) % 6] ?? p(0, 0), sunT[k] ?? p(0, 0))

const petal = (k: number): DesignPiece => {
  const a = sunV[k] ?? p(0, 0)
  const b = sunV[(k + 1) % 6] ?? p(0, 0)
  const tip = sunT[k] ?? p(0, 0)
  return { shape: "rhombus", points: [a, b, tip, p(a.x + tip.x - b.x, a.y + tip.y - b.y)] }
}

const PatternDesigns: ReadonlyArray<MosaicDesign> = [
  { name: "sun", pieces: [hexAround(0, 0), ray(0), ray(1), ray(2), ray(3), ray(4), ray(5)] },
  {
    name: "boat",
    pieces: [
      { shape: "trapezoid", points: [p(-2, 0), p(0, 0), p(-0.5, H), p(-1.5, H)] },
      tri(p(0, 0), p(-0.5, H), p(0.5, H)),
      { shape: "trapezoid", points: [p(0, 0), p(2, 0), p(1.5, H), p(0.5, H)] },
      { shape: "trapezoid", points: [p(-1, 0), p(1, 0), p(0.5, -H), p(-0.5, -H)] },
      tri(p(-0.5, -H), p(0.5, -H), p(0, -2 * H))
    ]
  },
  {
    name: "house",
    pieces: [
      sq(0, 0),
      sq(1, 0),
      sq(0, 1),
      sq(1, 1),
      { shape: "trapezoid", points: [p(0, 0), p(2, 0), p(1.5, -H), p(0.5, -H)] },
      tri(p(0.5, -H), p(1.5, -H), p(1, -2 * H))
    ]
  },
  {
    name: "tree",
    pieces: [
      hexAround(1.5, -H),
      tri(p(0, 0), p(1, 0), p(0.5, -H)),
      tri(p(2, 0), p(3, 0), p(2.5, -H)),
      tri(p(1, -2 * H), p(2, -2 * H), p(1.5, -3 * H)),
      sq(1, 0)
    ]
  },
  {
    name: "rocket",
    pieces: [
      sq(0, -1),
      sq(0, -2),
      tri(p(0, -2), p(1, -2), p(0.5, -2 - H)),
      tri(p(0, 0), p(0, -1), p(-H, -0.5)),
      tri(p(1, 0), p(1, -1), p(1 + H, -0.5)),
      tri(p(0, 0), p(1, 0), p(0.5, H))
    ]
  },
  {
    name: "castle",
    pieces: [
      sq(0, 0),
      sq(1, 0),
      sq(2, 0),
      sq(1, -1),
      tri(p(0, 0), p(1, 0), p(0.5, -H)),
      tri(p(2, 0), p(3, 0), p(2.5, -H)),
      tri(p(1, -1), p(2, -1), p(1.5, -1 - H))
    ]
  },
  {
    name: "cat",
    pieces: [
      {
        shape: "hexagon",
        points: [p(0, -1), p(-H, -0.5), p(-H, 0.5), p(0, 1), p(H, 0.5), p(H, -0.5)]
      },
      tri(p(0, -1), p(-H, -0.5), p(-H, -1.5)),
      tri(p(0, -1), p(H, -0.5), p(H, -1.5))
    ]
  },
  { name: "fish", pieces: [hexAround(0, 0), ray(0), ray(5), ray(1), ray(4)] },
  {
    name: "flower",
    pieces: [hexAround(0, 0), petal(0), petal(1), petal(2), petal(3), petal(4), petal(5)]
  }
]

interface Move {
  readonly turns: number
  readonly dx: number
  readonly dy: number
  readonly mirror?: boolean
}

const turn45 = (point: Point, turns: number): Point => {
  const angle = (turns * Math.PI) / 4
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return p(point.x * cos - point.y * sin, point.x * sin + point.y * cos)
}

const movePiece = (piece: DesignPiece, move: Move): DesignPiece => ({
  shape: piece.shape,
  points: piece.points.map((point) => {
    const turned = turn45(move.mirror === true ? p(-point.x, point.y) : point, move.turns)
    return p(turned.x + move.dx, turned.y + move.dy)
  })
})

const BigPair: ReadonlyArray<DesignPiece> = [
  { shape: "tanLarge", points: [p(0, 0), p(4, 0), p(2, 2)] },
  { shape: "tanLarge", points: [p(0, 0), p(2, 2), p(0, 4)] }
]

const RestFive: ReadonlyArray<DesignPiece> = [
  { shape: "tanMedium", points: [p(4, 2), p(4, 4), p(2, 4)] },
  { shape: "tanParallelogram", points: [p(4, 0), p(4, 2), p(3, 3), p(3, 1)] },
  { shape: "tanSmall", points: [p(3, 1), p(3, 3), p(2, 2)] },
  { shape: "tanSquare", points: [p(2, 2), p(3, 3), p(2, 4), p(1, 3)] },
  { shape: "tanSmall", points: [p(1, 3), p(2, 4), p(0, 4)] }
]

const tangram = (name: DesignName, big: Move, rest: Move): MosaicDesign => ({
  name,
  pieces: [...BigPair.map((piece) => movePiece(piece, big)), ...RestFive.map((piece) => movePiece(piece, rest))]
})

const TangramDesigns: ReadonlyArray<MosaicDesign> = [
  tangram("square", { turns: 0, dx: 0, dy: 0 }, { turns: 0, dx: 0, dy: 0 }),
  tangram("kite", { turns: 1, dx: 0, dy: 0 }, { turns: 1, dx: 0, dy: 0 }),
  tangram("mountain", { turns: 6, dx: 0, dy: 0 }, { turns: 0, dx: -4, dy: -4 }),
  tangram("sailboat", { turns: 4, dx: 0, dy: 4 }, { turns: 1, dx: -1.5, dy: 4 - 2 * Math.SQRT2 })
]

export const MosaicDesigns: ReadonlyArray<MosaicDesign> = [...PatternDesigns, ...TangramDesigns]

export const findDesign = (name: DesignName): MosaicDesign | undefined =>
  MosaicDesigns.find((design) => design.name === name)

export const GlassColors = [
  BrandSun,
  "#E53935",
  "#1E88E5",
  "#43A047",
  "#FB8C00",
  "#8E24AA",
  "#F06292",
  "#26A69A",
  "#4FC3F7",
  "#9CCC65"
] as const

export const ShapeGlass: Readonly<Record<MosaicShape, number>> = {
  hexagon: 0,
  trapezoid: 1,
  rhombus: 2,
  triangle: 3,
  square: 4,
  tanLarge: 1,
  tanMedium: 0,
  tanSmall: 3,
  tanSquare: 4,
  tanParallelogram: 5
}

export const TanGlass: ReadonlyArray<number> = [1, 2, 0, 5, 3, 4, 6]

export const MosaicScene = {
  lead: Ink,
  stone: "#E9DDC4",
  stoneDark: "#C9B48F",
  pane: "#DCE9FF",
  hole: "#F7FAFF",
  outline: Ink,
  innerLine: "#7D86B8",
  hint: BrandSun,
  sky: "#9ED8FF",
  light: "#FFF6C9",
  tray: "#FFF8E1",
  trayEdge: "#E7D9AE",
  white: "#FFFFFF"
} as const
