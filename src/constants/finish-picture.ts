import type { HexColor } from "../domain/coloring.ts"
import { BrandGrape, BrandPink, Ink } from "./brand.ts"

export const FinishPictureIds = ["heart", "apple", "tree", "house", "butterfly", "rocket", "cat", "crown"] as const
export type FinishPictureId = (typeof FinishPictureIds)[number]

export type FinishPartKind = "joined" | "shape" | "line"

export interface FinishPart {
  readonly kind: FinishPartKind
  readonly round: boolean
  readonly fill: HexColor | null
  readonly half: ReadonlyArray<number>
}

export interface FinishPicture {
  readonly id: FinishPictureId
  readonly pool: "simple" | "detailed"
  readonly parts: ReadonlyArray<FinishPart>
}

const ring = (x: number, y: number, r: number, count = 10): ReadonlyArray<number> =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    return [Math.round((x + Math.cos(angle) * r) * 1000) / 1000, Math.round((y + Math.sin(angle) * r) * 1000) / 1000]
  }).flat()

const FinishFills = {
  pink: "#FF8FB1",
  red: "#EF5350",
  green: "#66BB6A",
  leaf: "#81C784",
  brown: "#A1887F",
  sky: "#64B5F6",
  sun: "#FFD54F",
  orange: "#FFA726",
  lilac: "#B39DDB",
  wall: "#FFE0B2",
  white: "#FFFFFF",
  gray: "#B0BEC5"
} as const

export const FinishPictures: ReadonlyArray<FinishPicture> = [
  {
    id: "heart",
    pool: "simple",
    parts: [
      {
        kind: "joined",
        round: true,
        fill: FinishFills.pink,
        half: [0.5, 0.32, 0.42, 0.2, 0.3, 0.16, 0.18, 0.22, 0.12, 0.36, 0.16, 0.52, 0.28, 0.66, 0.4, 0.77, 0.5, 0.86]
      }
    ]
  },
  {
    id: "apple",
    pool: "simple",
    parts: [
      {
        kind: "joined",
        round: true,
        fill: FinishFills.red,
        half: [0.5, 0.3, 0.42, 0.25, 0.3, 0.25, 0.2, 0.33, 0.16, 0.48, 0.19, 0.64, 0.27, 0.78, 0.38, 0.86, 0.5, 0.84]
      },
      { kind: "joined", round: false, fill: FinishFills.brown, half: [0.5, 0.3, 0.48, 0.29, 0.47, 0.14, 0.5, 0.13] }
    ]
  },
  {
    id: "tree",
    pool: "simple",
    parts: [
      {
        kind: "joined",
        round: true,
        fill: FinishFills.green,
        half: [
          0.5, 0.1, 0.38, 0.13, 0.3, 0.23, 0.22, 0.3, 0.18, 0.43, 0.24, 0.53, 0.2, 0.62, 0.3, 0.7, 0.42, 0.7, 0.5, 0.7
        ]
      },
      {
        kind: "joined",
        round: false,
        fill: FinishFills.brown,
        half: [0.5, 0.7, 0.43, 0.7, 0.43, 0.9, 0.5, 0.9]
      }
    ]
  },
  {
    id: "house",
    pool: "simple",
    parts: [
      { kind: "joined", round: false, fill: FinishFills.red, half: [0.5, 0.12, 0.15, 0.44, 0.5, 0.44] },
      {
        kind: "joined",
        round: false,
        fill: FinishFills.wall,
        half: [0.5, 0.44, 0.23, 0.44, 0.23, 0.88, 0.5, 0.88]
      },
      { kind: "shape", round: false, fill: FinishFills.sky, half: [0.29, 0.53, 0.4, 0.53, 0.4, 0.64, 0.29, 0.64] },
      {
        kind: "joined",
        round: false,
        fill: FinishFills.brown,
        half: [0.5, 0.68, 0.45, 0.68, 0.45, 0.88, 0.5, 0.88]
      }
    ]
  },
  {
    id: "butterfly",
    pool: "detailed",
    parts: [
      {
        kind: "shape",
        round: true,
        fill: FinishFills.orange,
        half: [0.46, 0.42, 0.36, 0.24, 0.22, 0.14, 0.1, 0.2, 0.1, 0.36, 0.2, 0.48, 0.34, 0.5, 0.46, 0.48]
      },
      {
        kind: "shape",
        round: true,
        fill: FinishFills.lilac,
        half: [0.46, 0.53, 0.32, 0.56, 0.18, 0.66, 0.2, 0.8, 0.32, 0.82, 0.42, 0.72, 0.47, 0.6]
      },
      {
        kind: "joined",
        round: true,
        fill: FinishFills.brown,
        half: [0.5, 0.26, 0.475, 0.3, 0.465, 0.5, 0.475, 0.72, 0.5, 0.76]
      },
      { kind: "line", round: true, fill: null, half: [0.48, 0.27, 0.44, 0.17, 0.4, 0.12] }
    ]
  },
  {
    id: "rocket",
    pool: "detailed",
    parts: [
      {
        kind: "joined",
        round: true,
        fill: FinishFills.gray,
        half: [0.5, 0.06, 0.44, 0.12, 0.39, 0.24, 0.37, 0.4, 0.37, 0.56, 0.38, 0.7, 0.5, 0.7]
      },
      {
        kind: "shape",
        round: false,
        fill: FinishFills.red,
        half: [0.37, 0.52, 0.24, 0.66, 0.24, 0.8, 0.38, 0.7]
      },
      {
        kind: "joined",
        round: true,
        fill: FinishFills.sky,
        half: [0.5, 0.25, 0.46, 0.26, 0.44, 0.3, 0.46, 0.34, 0.5, 0.35]
      },
      {
        kind: "joined",
        round: true,
        fill: FinishFills.orange,
        half: [0.5, 0.7, 0.43, 0.7, 0.42, 0.8, 0.46, 0.84, 0.5, 0.92]
      }
    ]
  },
  {
    id: "cat",
    pool: "detailed",
    parts: [
      {
        kind: "joined",
        round: false,
        fill: FinishFills.sun,
        half: [
          0.5, 0.3, 0.38, 0.3, 0.29, 0.15, 0.25, 0.33, 0.19, 0.44, 0.18, 0.58, 0.23, 0.7, 0.32, 0.78, 0.42, 0.82, 0.5,
          0.83
        ]
      },
      { kind: "shape", round: true, fill: FinishFills.green, half: ring(0.38, 0.5, 0.045) },
      { kind: "joined", round: false, fill: BrandPink, half: [0.5, 0.6, 0.46, 0.6, 0.5, 0.65] },
      { kind: "line", round: false, fill: null, half: [0.38, 0.64, 0.2, 0.6] },
      { kind: "line", round: false, fill: null, half: [0.38, 0.68, 0.21, 0.72] }
    ]
  },
  {
    id: "crown",
    pool: "detailed",
    parts: [
      {
        kind: "joined",
        round: false,
        fill: FinishFills.sun,
        half: [0.5, 0.2, 0.43, 0.46, 0.33, 0.24, 0.27, 0.5, 0.14, 0.3, 0.2, 0.74, 0.5, 0.74]
      },
      { kind: "shape", round: true, fill: FinishFills.red, half: ring(0.32, 0.62, 0.04) },
      {
        kind: "joined",
        round: true,
        fill: BrandGrape,
        half: [0.5, 0.56, 0.46, 0.58, 0.45, 0.62, 0.46, 0.66, 0.5, 0.68]
      }
    ]
  }
]

export const FinishColors = {
  paper: "#FFFFFF",
  ink: Ink,
  pen: BrandGrape,
  guide: "#7E8CE0",
  axis: "#C9D6F2"
} as const
