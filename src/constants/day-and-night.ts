import type { HexColor } from "../domain/coloring.ts"

export const PhaseIds = ["day", "night"] as const
export type Phase = (typeof PhaseIds)[number]

export const NightPartIds = ["sky", "light", "hill", "roof", "wall", "door", "window", "tree", "cloud", "path"] as const
export type NightPart = (typeof NightPartIds)[number]

export const DayCrayonIds = ["sky", "sun", "grass", "poppy", "tangerine", "bubblegum", "cocoa", "snow"] as const
export const NightCrayonIds = ["midnight", "dusk", "pine", "ocean", "slate", "moon", "lamp", "plum"] as const
export const DayNightCrayonIds = [...DayCrayonIds, ...NightCrayonIds] as const
export type DayNightCrayon = (typeof DayNightCrayonIds)[number]

export const PhaseCrayons: Readonly<Record<Phase, ReadonlyArray<DayNightCrayon>>> = {
  day: DayCrayonIds,
  night: NightCrayonIds
}

export const PhaseDecoys: Readonly<Record<Phase, ReadonlyArray<DayNightCrayon>>> = {
  day: ["midnight", "pine", "plum", "slate"],
  night: ["sky", "grass", "poppy", "tangerine", "bubblegum"]
}

export const DayNightInks: Readonly<Record<DayNightCrayon, HexColor>> = {
  sky: "#5BC0F8",
  sun: "#FFD43B",
  grass: "#66BB6A",
  poppy: "#EF5350",
  tangerine: "#FFA726",
  bubblegum: "#F48FB1",
  cocoa: "#A1887F",
  snow: "#FFFFFF",
  midnight: "#1A2350",
  dusk: "#4A3B8F",
  pine: "#1E5A4A",
  ocean: "#22577A",
  slate: "#546E7A",
  moon: "#E8EAF6",
  lamp: "#F9D56E",
  plum: "#5E2B5C"
}

export const PartDefaults: Readonly<Record<Phase, Readonly<Record<NightPart, DayNightCrayon>>>> = {
  day: {
    sky: "sky",
    light: "sun",
    hill: "grass",
    roof: "poppy",
    wall: "snow",
    door: "cocoa",
    window: "sky",
    tree: "grass",
    cloud: "snow",
    path: "tangerine"
  },
  night: {
    sky: "midnight",
    light: "moon",
    hill: "pine",
    roof: "plum",
    wall: "slate",
    door: "dusk",
    window: "lamp",
    tree: "pine",
    cloud: "slate",
    path: "dusk"
  }
}

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

const SharedPaths = {
  sky: "M0 18A18 18 0 0 1 18 0h264a18 18 0 0 1 18 18v122H0z",
  hill: "M0 128c50-22 110-26 160-8 50 18 100 14 140-4v66a18 18 0 0 1-18 18H18a18 18 0 0 1-18-18z",
  roof: "M46 106L104 60l58 46z",
  wall: "M58 104h92v66H58z",
  door: "M93 132h24v38H93z",
  window: "M68 114h18v18H68z M124 114h18v18h-18z",
  tree: "M226 84c16 0 28 12 28 26 0 4-1 8-3 11 6 4 9 10 9 17 0 12-10 20-22 20h-26c-12 0-22-8-22-20 0-7 3-13 9-17-2-3-3-7-3-11 0-14 12-26 30-26z",
  cloud: "M40 60c-12 0-16-15-5-19 1-12 17-17 25-9 6-11 27-9 29 4 12-1 17 14 7 20-2 3-6 4-11 4z",
  path: "M95 170h20l20 30H75z"
} as const

export const NightPartPaths: Readonly<Record<Phase, Readonly<Record<NightPart, string>>>> = {
  day: { ...SharedPaths, light: circle(244, 44, 22) },
  night: { ...SharedPaths, light: "M252 22a24 24 0 1 0 14 40 20 20 0 1 1-14-40z" }
}

export const NightDrawOrder: ReadonlyArray<NightPart> = [
  "sky",
  "light",
  "cloud",
  "hill",
  "path",
  "tree",
  "wall",
  "roof",
  "door",
  "window"
]

export const NightTrims = {
  trunk: "#6D4C41",
  trunkPath: "M220 158h12v18h-12z",
  knob: { x: 111, y: 152, r: 2.5 },
  stars: [
    { x: 150, y: 26, r: 5 },
    { x: 196, y: 58, r: 4 },
    { x: 120, y: 44, r: 3.5 },
    { x: 24, y: 92, r: 3.5 },
    { x: 278, y: 92, r: 4 },
    { x: 176, y: 18, r: 3 }
  ],
  star: "#FFF3B0",
  unpainted: "#FFFFFF",
  backdrop: "#FFF8E1"
} as const
