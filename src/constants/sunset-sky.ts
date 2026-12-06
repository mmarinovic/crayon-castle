import type { HexColor } from "../domain/coloring.ts"

export const SunsetColorIds = [
  "indigo",
  "violet",
  "magenta",
  "pink",
  "coral",
  "orange",
  "gold",
  "cream",
  "paleSky",
  "blue"
] as const
export type SunsetColor = (typeof SunsetColorIds)[number]

export const SunsetInks: Readonly<Record<SunsetColor, HexColor>> = {
  indigo: "#2B2D6E",
  violet: "#5B3A8C",
  magenta: "#9C3D8F",
  pink: "#E0558A",
  coral: "#FF7A59",
  orange: "#FF9F1C",
  gold: "#FFC845",
  cream: "#FFE8A3",
  paleSky: "#9FD8F0",
  blue: "#3A86C8"
}

export const SunsetSceneIds = ["city", "beach", "mountains", "farm"] as const
export type SunsetScene = (typeof SunsetSceneIds)[number]

export interface SunsetDrawing {
  readonly land: string
  readonly lights: string
  readonly sun: { readonly x: number; readonly y: number; readonly r: number }
}

export const SunsetDrawings: Readonly<Record<SunsetScene, SunsetDrawing>> = {
  city: {
    land: "M0 200V150h20v-20h16v30h14v-50h24v40h10v-24h18v34h16v-60h8v-10h8v10h8v60h14v-30h22v20h12v-46h26v56h12v-24h18v30h14v-18H300V200z",
    lights:
      "M54 118h6v6h-6z M64 132h6v6h-6z M54 142h6v6h-6z M128 108h6v6h-6z M128 122h6v6h-6z M140 136h6v6h-6z M222 112h6v6h-6z M232 126h6v6h-6z M222 140h6v6h-6z",
    sun: { x: 196, y: 112, r: 26 }
  },
  beach: {
    land: "M0 200V170c34-12 78-12 112 2 12 5 24 8 36 8H300V200z M58 172c2-32 10-54 24-70l5 3c-12 17-19 38-21 67z M84 102c-14-12-34-12-46-2 16-4 30-2 46 6z M84 102c-4-18-18-28-34-28 14 6 24 14 30 30z M84 102c8-16 26-22 42-16-16 2-28 8-38 20z M84 102c18-4 34 4 40 18-12-8-24-12-38-14z M200 172h54l-9 10h-36z M226 170v-36l20 32z",
    lights: "",
    sun: { x: 166, y: 140, r: 30 }
  },
  mountains: {
    land: "M0 200V150l40-30 30 22 50-50 40 36 30-20 50 44 30-18 30 22V200z M52 200l11-34 11 34z M78 200l9-26 9 26z M224 200l11-34 11 34z M250 200l9-24 9 24z",
    lights: "",
    sun: { x: 150, y: 104, r: 24 }
  },
  farm: {
    land: "M0 200V168c60-18 140-22 200-8s80 10 100 6V200z M38 168v-30l22-18 22 18v30z M214 166l6-50h8l6 50z M224 116L194 104l2-6z M224 116l12-30 6 2z M224 116l30 12-2 6z M224 116l-12 30-6-2z M120 162c0-14 8-22 18-22s18 8 18 22z",
    lights: "M54 146h12v10h-12z",
    sun: { x: 140, y: 122, r: 28 }
  }
}

export const SunsetTrims = {
  land: "#1E1A3A",
  lights: "#FFD966",
  sun: "#FFF3C4",
  glow: "#FFFFFF",
  empty: "#FFFFFF"
} as const
