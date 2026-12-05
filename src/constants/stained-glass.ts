import { jewelTone } from "../engine/stained-glass.ts"
import { Crayons } from "./palette.ts"
import type { CrayonId } from "./palette.ts"

const JewelCrayons = [
  "red",
  "pink",
  "orange",
  "gold",
  "yellow",
  "lime",
  "green",
  "teal",
  "sky-blue",
  "blue",
  "navy",
  "purple"
] as const

export interface JewelGlass {
  readonly id: CrayonId | "clear"
  readonly glass: string
}

export const ClearGlass = "#eef5ff"

export const JewelGlasses: ReadonlyArray<JewelGlass> = [
  ...JewelCrayons.flatMap((id) => {
    const crayon = Crayons.find((candidate) => candidate.id === id)
    return crayon === undefined ? [] : [{ id, glass: jewelTone(crayon.ink) }]
  }),
  { id: "clear", glass: ClearGlass }
]

export const GlassColors = {
  lead: "#2b2633",
  leadShine: "rgba(255, 255, 255, 0.18)",
  emptyGlass: "#cfe0f2",
  emptyGlassNight: "#3a4670",
  stone: "#cdbfa8",
  stoneDark: "#a8977d",
  stoneLine: "#8f7f67",
  frame: "#b5a389",
  frameDark: "#7e6d55",
  floor: "#9e8f79",
  floorNight: "#4a4560",
  floorLine: "#7c6e5b",
  wallNight: "#5d5672",
  wallNightDark: "#433d58",
  skyDay: "#8fd3ff",
  skyDawn: "#ffc38a",
  skyNight: "#1d2459",
  skyNightLow: "#3b2f78",
  sun: "#ffd23f",
  sunRim: "#ff9f1c",
  moon: "#f4f1d6",
  moonShade: "#c9c4a3",
  star: "#fff8c4",
  track: "rgba(255, 255, 255, 0.7)",
  shine: "rgba(255, 255, 255, 0.85)",
  dim: "#0b0a2a",
  skyDayLow: "#c9ecff",
  sunGlow: "#fffbe6",
  halo: "#fff6c8",
  cheek: "#ff8fa3",
  gemShade: "rgba(0, 0, 0, 0.18)",
  white: "#ffffff"
} as const

export const DemoGlass = [
  "#b0122b",
  "#1f4fbf",
  "#e8a412",
  "#13804a",
  "#6d1fa6",
  "#0e8f9a",
  "#d4511c",
  "#c2185b",
  "#f2d01c"
] as const

const noise = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.55"/></filter><rect width="160" height="160" filter="url(#n)"/></svg>`

export const GlassTexture = `data:image/svg+xml,${encodeURIComponent(noise)}`
