import { BrandSun, Ink } from "./brand.ts"
import { clamp } from "../engine/geometry.ts"
import type { HexColor } from "../domain/coloring.ts"

const HuntColorIds = [
  "red",
  "blue",
  "yellow",
  "green",
  "orange",
  "purple",
  "pink",
  "brown",
  "black",
  "white",
  "gray"
] as const
export type HuntColor = (typeof HuntColorIds)[number]

export interface HuntPaint {
  readonly fill: HexColor
  readonly shade: HexColor
  readonly shine: HexColor
}

export const HuntPaints: Readonly<Record<HuntColor, HuntPaint>> = {
  red: { fill: "#EE3B3B", shade: "#B71C1C", shine: "#FF9A9A" },
  blue: { fill: "#2F80ED", shade: "#1A4FA3", shine: "#9CC8FF" },
  yellow: { fill: "#FFD52E", shade: "#E0A800", shine: "#FFF3A8" },
  green: { fill: "#3DBB5C", shade: "#1F7A3A", shine: "#A6EBB7" },
  orange: { fill: "#FF8A1F", shade: "#C65A00", shine: "#FFC88F" },
  purple: { fill: "#9150E0", shade: "#5E2BA3", shine: "#D2B3FA" },
  pink: { fill: "#FF7EB6", shade: "#D94C8A", shine: "#FFC7DF" },
  brown: { fill: "#8B5A35", shade: "#5C3A1F", shine: "#C79A72" },
  black: { fill: "#26232E", shade: "#000000", shine: "#6E6A7D" },
  white: { fill: "#FFFFFF", shade: "#D5DAE6", shine: "#FFFFFF" },
  gray: { fill: "#9AA0AA", shade: "#6B717C", shine: "#D7DBE2" }
}

const HuntShapes = [
  "ball",
  "balloon",
  "block",
  "book",
  "car",
  "star",
  "flower",
  "kite",
  "cup",
  "hat",
  "umbrella",
  "bucket",
  "fish",
  "shell",
  "boat",
  "apple",
  "butterfly",
  "sock",
  "teapot",
  "cupcake",
  "lollipop",
  "bird",
  "heart",
  "bowl",
  "crayon"
] as const
export type HuntShape = (typeof HuntShapes)[number]

const HuntSceneIds = ["room", "park", "beach", "kitchen"] as const
export type HuntSceneId = (typeof HuntSceneIds)[number]

interface HuntSpot {
  readonly kind: HuntShape
  readonly x: number
  readonly y: number
  readonly size: number
  readonly tilt: number
}

export interface HuntScene {
  readonly id: HuntSceneId
  readonly spots: ReadonlyArray<HuntSpot>
}

type Row = ReadonlyArray<HuntShape | null>

const Columns = [0.085, 0.252, 0.418, 0.584, 0.75, 0.915] as const
const Rows = [0.105, 0.3, 0.5, 0.7, 0.895] as const
const Wobble = [0, 0.018, -0.014, 0.01, -0.02, 0.012, -0.006] as const
const Sizes = [112, 120, 104, 116, 108, 124, 100] as const
const Tilts = [-8, 6, 0, -12, 10, -4, 8] as const

const layout = (rows: ReadonlyArray<Row>): ReadonlyArray<HuntSpot> =>
  rows.flatMap((row, rowIndex) =>
    row.flatMap((kind, column) => {
      if (kind === null) {
        return []
      }
      const turn = rowIndex * 6 + column
      const shift = rowIndex % 2 === 1 ? 0.025 : -0.012
      return [
        {
          kind,
          x: clamp((Columns[column] ?? 0.5) + shift + (Wobble[turn % 7] ?? 0) * 0.6, 0.08, 0.92),
          y: (Rows[rowIndex] ?? 0.5) + (Wobble[(turn + 3) % 7] ?? 0),
          size: Sizes[turn % 7] ?? 110,
          tilt: Tilts[turn % 7] ?? 0
        }
      ]
    })
  )

export const HuntScenes: ReadonlyArray<HuntScene> = [
  {
    id: "room",
    spots: layout([
      [null, null, "balloon", "star", "kite", "balloon"],
      ["book", "block", "car", "crayon", "book", "teapot"],
      ["ball", "cup", "sock", "heart", "lollipop", "boat"],
      ["block", "hat", "crayon", "ball", "car", "butterfly"],
      ["sock", "cupcake", "umbrella", "block", "star", "ball"]
    ])
  },
  {
    id: "park",
    spots: layout([
      ["kite", "bird", "balloon", "butterfly", "kite", null],
      ["balloon", "butterfly", "bird", "apple", "flower", "umbrella"],
      ["flower", "ball", "hat", "flower", "car", "butterfly"],
      ["apple", "bucket", "flower", "heart", "ball", "boat"],
      ["lollipop", "flower", "cupcake", "flower", "sock", "flower"]
    ])
  },
  {
    id: "beach",
    spots: layout([
      [null, "bird", "kite", "bird", "balloon", "boat"],
      ["boat", "fish", "star", "fish", "umbrella", "fish"],
      ["umbrella", "shell", "ball", "hat", "shell", "bucket"],
      ["shell", "bucket", "star", "lollipop", "ball", "shell"],
      ["hat", "star", "bucket", "shell", "cup", "fish"]
    ])
  },
  {
    id: "kitchen",
    spots: layout([
      ["cup", "teapot", null, null, "cup", "bowl"],
      ["apple", "bowl", "lollipop", "cupcake", "teapot", "book"],
      ["cupcake", "apple", "cup", "bowl", "apple", "heart"],
      ["teapot", "star", "apple", "cupcake", "cup", "lollipop"],
      ["bowl", "heart", "cupcake", "apple", "teapot", "fish"]
    ])
  }
]

export interface HuntLevel {
  readonly id: string
  readonly scene: HuntSceneId
  readonly colors: ReadonlyArray<HuntColor>
}

const Basic: ReadonlyArray<HuntColor> = ["red", "blue", "yellow", "green"]

export const HuntLevels: ReadonlyArray<HuntLevel> = [
  { id: "room-1", scene: "room", colors: Basic },
  { id: "park-1", scene: "park", colors: Basic },
  { id: "beach-1", scene: "beach", colors: [...Basic, "orange", "purple"] },
  { id: "kitchen-1", scene: "kitchen", colors: ["red", "yellow", "green", "orange", "purple", "pink"] },
  { id: "room-2", scene: "room", colors: ["blue", "green", "orange", "purple", "pink", "brown"] },
  { id: "park-2", scene: "park", colors: ["red", "yellow", "pink", "brown", "white", "gray"] },
  { id: "beach-2", scene: "beach", colors: ["blue", "green", "orange", "purple", "black", "white", "gray"] },
  { id: "kitchen-2", scene: "kitchen", colors: HuntColorIds }
]

export const ToddlerLevels: ReadonlyArray<HuntLevel> = [
  { id: "little-room", scene: "room", colors: ["red", "blue"] },
  { id: "little-park", scene: "park", colors: ["yellow", "green"] },
  { id: "little-beach", scene: "beach", colors: ["blue", "yellow"] },
  { id: "little-kitchen", scene: "kitchen", colors: ["red", "green"] }
]

export const ToddlerShapes: Readonly<Record<HuntSceneId, ReadonlyArray<HuntShape>>> = {
  room: ["ball", "balloon", "car", "block", "star", "book", "heart", "boat"],
  park: ["flower", "balloon", "butterfly", "kite", "ball", "apple", "bird", "umbrella"],
  beach: ["bucket", "fish", "ball", "shell", "boat", "star", "umbrella", "hat"],
  kitchen: ["cup", "apple", "teapot", "cupcake", "bowl", "lollipop", "heart", "star"]
}

export const HuntDecor = {
  ink: Ink,
  eye: "#FFFFFF",
  stick: "#FFF8E1",
  star: BrandSun,
  ring: BrandSun,
  wall: "#FFF1D6",
  wallStripe: "#FFE6B8",
  floor: "#F2C894",
  floorLine: "#E3B47C",
  rug: "#C9E7FF",
  rugEdge: "#9ED0F5",
  shelf: "#D9A066",
  sky: "#CDEBFF",
  skyLow: "#EAF6FF",
  cloud: "#FFFFFF",
  sun: "#FFE27A",
  sunGlow: "#FFF2B8",
  hill: "#C7EBC0",
  hillFar: "#DDF4D6",
  path: "#F6E2BE",
  sea: "#8FD3F4",
  seaDeep: "#6EC1EA",
  foam: "#E9F8FF",
  sand: "#FBE3A6",
  sandDot: "#EFCB80",
  tile: "#E8F4F1",
  tileLine: "#CDE5DF",
  counter: "#F7D9B5",
  counterTop: "#E6B98C",
  cabinet: "#FCE7CF",
  frame: "#FFFFFF",
  glass: "#D8EEFF"
} as const
