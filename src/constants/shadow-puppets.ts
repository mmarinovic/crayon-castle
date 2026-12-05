import type { Part } from "../engine/shadow-puppets.ts"
import { BrandMint, BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"
import type { HexColor } from "../domain/coloring.ts"

export const PuppetIds = ["bunny", "cat", "bird", "dino"] as const
export type PuppetId = (typeof PuppetIds)[number]

export interface PuppetLook {
  readonly color: HexColor
  readonly trim: string
  readonly parts: ReadonlyArray<Part>
  readonly eye: { readonly x: number; readonly y: number }
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, turn = 0): Part => ({
  kind: "ellipse",
  cx,
  cy,
  rx,
  ry,
  turn
})

const poly = (...points: ReadonlyArray<readonly [number, number]>): Part => ({
  kind: "poly",
  points: points.map(([x, y]) => ({ x, y }))
})

export const Puppets: Readonly<Record<PuppetId, PuppetLook>> = {
  bunny: {
    color: "#f6a5c0",
    trim: BrandPink,
    eye: { x: 9, y: 100 },
    parts: [
      ellipse(0, 6, 26, 7),
      ellipse(0, 42, 32, 38),
      ellipse(-32, 34, 11, 11),
      ellipse(2, 96, 25, 22),
      ellipse(-9, 136, 8, 26, -10),
      ellipse(13, 136, 8, 26, 12)
    ]
  },
  cat: {
    color: "#ffb347",
    trim: "#e07b00",
    eye: { x: 9, y: 98 },
    parts: [
      ellipse(0, 6, 24, 7),
      ellipse(0, 40, 29, 38),
      ellipse(0, 94, 25, 22),
      poly([-23, 100], [-19, 132], [-3, 112]),
      poly([23, 100], [19, 132], [3, 112]),
      poly([24, 12], [46, 18], [58, 40], [56, 64], [46, 74], [40, 68], [48, 52], [44, 30], [24, 26])
    ]
  },
  bird: {
    color: "#7cc6ff",
    trim: BrandSky,
    eye: { x: 30, y: 96 },
    parts: [
      poly([-12, 0], [-6, 0], [-6, 40], [-12, 40]),
      poly([6, 0], [12, 0], [12, 40], [6, 40]),
      ellipse(0, 62, 38, 28),
      ellipse(24, 92, 19, 18),
      poly([40, 98], [62, 90], [40, 84]),
      poly([-30, 66], [-66, 90], [-60, 62], [-34, 50]),
      poly([16, 106], [22, 124], [28, 106])
    ]
  },
  dino: {
    color: "#8fd694",
    trim: BrandMint,
    eye: { x: 48, y: 122 },
    parts: [
      poly([-26, 0], [-12, 0], [-12, 34], [-26, 34]),
      poly([10, 0], [24, 0], [24, 34], [10, 34]),
      ellipse(0, 46, 40, 27),
      poly([-34, 38], [-84, 18], [-36, 58]),
      poly([12, 58], [28, 116], [46, 114], [34, 52]),
      ellipse(44, 120, 20, 13),
      poly([-24, 68], [-16, 84], [-8, 72]),
      poly([-6, 73], [2, 89], [10, 73]),
      poly([12, 70], [18, 86], [26, 70])
    ]
  }
}

export const LampLights = [7, 1, 2, 4] as const

export type LightName = "red" | "green" | "blue" | "yellow" | "sky" | "pink" | "white" | "dark"

export const LightNames: ReadonlyArray<LightName> = ["dark", "red", "green", "yellow", "blue", "pink", "sky", "white"]

export const LampGlow: ReadonlyArray<HexColor> = [
  "#fff3d1",
  "#ff2e3f",
  "#22e05a",
  "#fff3d1",
  "#3d63ff",
  "#fff3d1",
  "#fff3d1",
  "#fff3d1"
]

export const LightSwatch: ReadonlyArray<HexColor> = [
  "#2a2350",
  "#ff3b4a",
  "#2fd36b",
  "#ffe14d",
  "#4a6dff",
  "#ff5ce1",
  "#4de3ff",
  "#ffffff"
]

export const StageColors = {
  ambient: Ink,
  floor: "#e7b98a",
  floorLine: "#c48a55",
  curtain: "#d6334d",
  curtainDark: "#a3203a",
  curtainFold: "#ef5a70",
  valance: BrandSun,
  pole: "#615b8c",
  target: BrandSun,
  goal: BrandSun,
  ghost: "#ffffff"
} as const
