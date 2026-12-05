import type { Array as Arr } from "effect"
import type { SceneShape, StoryInfo, StoryKind } from "../engine/story-strips.ts"
import { BrandGrape, BrandMint, BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"

export const StoryInk = Ink

export const StoryGalleryMat = "#eaf0ff"

export const StoryPaper = "#ffffff"

export const StoryBadge = BrandSun

const C = {
  sky: "#bfe6ff",
  grey: "#c9d3e6",
  cloud: "#ffffff",
  grass: "#8fd98a",
  meadow: "#6fc46a",
  soil: "#a8744f",
  sun: BrandSun,
  skin: "#ffd7b5",
  skinDeep: "#c98b5e",
  hair: "#6b4a2b",
  hairDark: "#2f2a44",
  hairGold: "#f2b13c",
  pants: "#5b6bd6",
  red: "#e53935",
  blue: BrandSky,
  pink: BrandPink,
  mint: BrandMint,
  purple: BrandGrape,
  orange: "#fb8c00",
  yellow: "#fdd835",
  white: "#ffffff",
  cream: "#fff8e1",
  wall: "#fff1dc",
  floor: "#f0d2a8",
  wood: "#d9a066",
  snow: "#f4f8ff",
  snowSky: "#d6e9ff",
  water: "#6cc6f0",
  sea: BrandSky,
  sand: "#f5d78e",
  leaf: "#43a047",
  trunk: "#9a6a43",
  cheek: "#ffb3c7",
  choc: "#8d5a3b",
  cone: "#e8b46a",
  night: "#ffe9a8",
  oven: "#c9cfe0"
} as const

type Mood = "happy" | "sad" | "surprised" | "calm" | "proud"
type Pose = "down" | "up" | "hold" | "reach" | "run"

interface KidLook {
  readonly shirt: string
  readonly hair?: string
  readonly skin?: string
  readonly pose?: Pose
}

const circle = (cx: number, cy: number, r: number, fill: string, line?: number): SceneShape =>
  line === undefined ? { kind: "circle", cx, cy, r, fill } : { kind: "circle", cx, cy, r, fill, line }

const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, line?: number): SceneShape =>
  line === undefined ? { kind: "ellipse", cx, cy, rx, ry, fill } : { kind: "ellipse", cx, cy, rx, ry, fill, line }

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, line?: number): SceneShape =>
  line === undefined ? { kind: "rect", x, y, w, h, r, fill } : { kind: "rect", x, y, w, h, r, fill, line }

const path = (d: string, fill: string, line?: number): SceneShape =>
  line === undefined ? { kind: "path", d, fill } : { kind: "path", d, fill, line }

const outdoors = (sky: string = C.sky, ground: string = C.grass): ReadonlyArray<SceneShape> => [
  rect(0, 0, 100, 100, sky, 0, 0),
  path("M0 74 Q25 68 50 72 T100 70 V100 H0 Z", ground, 0),
  path("M0 74 Q25 68 50 72 T100 70", "none", 1.4)
]

const indoors = (): ReadonlyArray<SceneShape> => [
  rect(0, 0, 100, 100, C.wall, 0, 0),
  rect(0, 72, 100, 28, C.floor, 0, 0),
  path("M0 72 H100", "none", 1.4),
  rect(64, 14, 24, 20, C.sky, 2, 1.4),
  path("M76 14 V34 M64 24 H88", "none", 1.2)
]

const sun = (x: number, y: number, r = 8): ReadonlyArray<SceneShape> => [
  path(
    Array.from({ length: 8 }, (_, index) => {
      const angle = (Math.PI / 4) * index
      const inner = r + 2.5
      const outer = r + 6
      return `M${(x + Math.cos(angle) * inner).toFixed(1)} ${(y + Math.sin(angle) * inner).toFixed(1)} L${(x + Math.cos(angle) * outer).toFixed(1)} ${(y + Math.sin(angle) * outer).toFixed(1)}`
    }).join(" "),
    "none",
    1.5
  ),
  circle(x, y, r, C.sun)
]

const cloud = (x: number, y: number, fill: string = C.cloud): SceneShape =>
  path(
    `M${x - 12} ${y + 5} Q${x - 15} ${y - 2} ${x - 7} ${y - 3} Q${x - 5} ${y - 10} ${x + 2} ${y - 7} Q${x + 9} ${y - 10} ${x + 11} ${y - 2} Q${x + 17} ${y} ${x + 12} ${y + 5} Z`,
    fill
  )

const rain = (x: number, y: number): SceneShape =>
  path(
    [0, 1, 2, 3].map((index) => `M${x - 9 + index * 6} ${y} l-2 6`).join(" ") +
      [0, 1, 2].map((index) => ` M${x - 6 + index * 6} ${y + 9} l-2 6`).join(""),
    "none",
    1.6
  )

const wind = (x: number, y: number): SceneShape =>
  path(
    `M${x} ${y} h14 q5 0 5 -4 q0 -3 -3 -3 M${x - 4} ${y + 7} h22 q5 0 5 4 q0 3 -3 3 M${x + 2} ${y + 14} h10`,
    "none",
    1.5
  )

const kid = (x: number, base: number, mood: Mood, look: KidLook): ReadonlyArray<SceneShape> => {
  const skin = look.skin ?? C.skin
  const hair = look.hair ?? C.hair
  const pose = look.pose ?? "down"
  const head = base - 31
  const arms: Record<Pose, string> = {
    down: `M${x - 6} ${base - 18} L${x - 10} ${base - 10} M${x + 6} ${base - 18} L${x + 10} ${base - 10}`,
    up: `M${x - 6} ${base - 18} L${x - 12} ${base - 28} M${x + 6} ${base - 18} L${x + 12} ${base - 28}`,
    hold: `M${x - 6} ${base - 18} L${x - 10} ${base - 10} M${x + 6} ${base - 18} L${x + 13} ${base - 17}`,
    reach: `M${x - 6} ${base - 18} L${x - 10} ${base - 10} M${x + 6} ${base - 18} L${x + 12} ${base - 30}`,
    run: `M${x - 6} ${base - 18} L${x - 12} ${base - 13} M${x + 6} ${base - 18} L${x + 11} ${base - 24}`
  }
  const legs =
    pose === "run"
      ? [
          path(`M${x - 3} ${base - 8} L${x - 8} ${base}`, "none", 3),
          path(`M${x + 3} ${base - 8} L${x + 7} ${base - 1}`, "none", 3)
        ]
      : [rect(x - 5, base - 8, 3.4, 8, C.pants, 1, 1.2), rect(x + 1.6, base - 8, 3.4, 8, C.pants, 1, 1.2)]
  const mouth: Record<Mood, SceneShape> = {
    happy: path(`M${x - 3} ${head + 3.5} Q${x} ${head + 6.5} ${x + 3} ${head + 3.5}`, "none", 1.2),
    proud: path(`M${x - 3.4} ${head + 3.2} Q${x} ${head + 7.4} ${x + 3.4} ${head + 3.2} Z`, C.white, 1.1),
    sad: path(`M${x - 3} ${head + 5.5} Q${x} ${head + 2.5} ${x + 3} ${head + 5.5}`, "none", 1.2),
    surprised: ellipse(x, head + 4.6, 1.5, 2, StoryInk, 0),
    calm: path(`M${x - 2} ${head + 4.4} L${x + 2} ${head + 4.4}`, "none", 1.2)
  }
  const eyes =
    mood === "proud"
      ? [path(`M${x - 4.4} ${head} q1.4 -1.6 2.8 0 M${x + 1.6} ${head} q1.4 -1.6 2.8 0`, "none", 1.1)]
      : [circle(x - 3, head, 1.1, StoryInk, 0), circle(x + 3, head, 1.1, StoryInk, 0)]
  return [
    ...legs,
    path(arms[pose], "none", 2.6),
    path(
      `M${x - 7} ${base - 7} L${x - 6} ${base - 19} Q${x} ${base - 23} ${x + 6} ${base - 19} L${x + 7} ${base - 7} Z`,
      look.shirt
    ),
    circle(x, head, 8, skin),
    path(
      `M${x - 8} ${head - 1} Q${x - 8.4} ${head - 9.6} ${x} ${head - 9} Q${x + 8.4} ${head - 9.6} ${x + 8} ${head - 1} Q${x + 4} ${head - 5} ${x} ${head - 4.4} Q${x - 4} ${head - 5} ${x - 8} ${head - 1} Z`,
      hair
    ),
    circle(x - 5, head + 2.6, 1.4, C.cheek, 0),
    circle(x + 5, head + 2.6, 1.4, C.cheek, 0),
    ...eyes,
    mouth[mood],
    ...(mood === "sad" ? [path(`M${x + 4.6} ${head + 1} q-1.2 2.4 0 3.2 q1.2 -0.8 0 -3.2 Z`, C.water, 0.6)] : []),
    ...(mood === "surprised"
      ? [path(`M${x - 4.6} ${head - 3.4} l3 -0.8 M${x + 1.6} ${head - 4.2} l3 0.8`, "none", 1)]
      : [])
  ]
}

const tree = (x: number, ground: number, lean = 0): ReadonlyArray<SceneShape> => [
  path(`M${x - 3} ${ground} L${x - 2} ${ground - 22} L${x + 2} ${ground - 22} L${x + 3} ${ground} Z`, C.trunk),
  circle(x + lean, ground - 30, 13, C.leaf),
  circle(x + lean - 8, ground - 24, 7, C.meadow),
  circle(x + lean + 8, ground - 25, 7, C.meadow)
]

const ball = (x: number, y: number): ReadonlyArray<SceneShape> => [
  circle(x, y, 4.5, C.yellow),
  path(`M${x - 4.5} ${y} Q${x} ${y - 3} ${x + 4.5} ${y}`, "none", 1)
]

const paintPot = (x: number, y: number, fill: string, tilt = 0): ReadonlyArray<SceneShape> => {
  const t = tilt
  return [
    path(`M${x - 7} ${y - 10 + t} L${x - 6} ${y} L${x + 6} ${y} L${x + 7} ${y - 10 - t} Z`, C.white),
    path(`M${x - 6.6} ${y - 6 + t * 0.6} L${x + 6.6} ${y - 6 - t * 0.6} L${x + 6} ${y} L${x - 6} ${y} Z`, fill, 1.2),
    ellipse(x, y - 10, 7, 2, fill)
  ]
}

const splat = (x: number, y: number, fill: string, size = 1): SceneShape =>
  path(
    `M${x - 16 * size} ${y} Q${x - 18 * size} ${y - 5 * size} ${x - 10 * size} ${y - 5 * size} Q${x - 8 * size} ${y - 10 * size} ${x - 2 * size} ${y - 6 * size} Q${x + 4 * size} ${y - 11 * size} ${x + 8 * size} ${y - 5 * size} Q${x + 18 * size} ${y - 6 * size} ${x + 16 * size} ${y} Q${x + 12 * size} ${y + 4 * size} ${x} ${y + 3 * size} Q${x - 12 * size} ${y + 4 * size} ${x - 16 * size} ${y} Z`,
    fill
  )

const plant = (x: number, ground: number, stage: 0 | 1 | 2 | 3): ReadonlyArray<SceneShape> => {
  if (stage === 0) {
    return [ellipse(x, ground + 4, 3, 2, C.choc)]
  }
  const height = stage === 1 ? 9 : stage === 2 ? 22 : 30
  const top = ground - height
  const leaves =
    stage === 1
      ? [
          path(
            `M${x} ${top + 3} Q${x - 7} ${top - 2} ${x - 8} ${top + 4} Q${x - 3} ${top + 6} ${x} ${top + 3} Z`,
            C.leaf
          ),
          path(
            `M${x} ${top + 3} Q${x + 7} ${top - 2} ${x + 8} ${top + 4} Q${x + 3} ${top + 6} ${x} ${top + 3} Z`,
            C.leaf
          )
        ]
      : [
          path(
            `M${x} ${ground - 8} Q${x - 9} ${ground - 14} ${x - 11} ${ground - 7} Q${x - 4} ${ground - 4} ${x} ${ground - 8} Z`,
            C.leaf
          ),
          path(
            `M${x} ${ground - 12} Q${x + 9} ${ground - 18} ${x + 11} ${ground - 11} Q${x + 4} ${ground - 8} ${x} ${ground - 12} Z`,
            C.leaf
          )
        ]
  const head =
    stage === 2
      ? [
          path(
            `M${x - 4} ${top + 2} Q${x} ${top - 8} ${x + 4} ${top + 2} Q${x} ${top + 5} ${x - 4} ${top + 2} Z`,
            C.pink
          )
        ]
      : stage === 3
        ? [
            ...[0, 1, 2, 3, 4, 5].map((index) => {
              const angle = (Math.PI / 3) * index
              return circle(x + Math.cos(angle) * 6.5, top + Math.sin(angle) * 6.5, 4.6, C.pink)
            }),
            circle(x, top, 4.4, C.yellow)
          ]
        : []
  return [path(`M${x} ${ground} L${x} ${top + (stage === 1 ? 3 : 2)}`, "none", 2.2), ...leaves, ...head]
}

const bee = (x: number, y: number): ReadonlyArray<SceneShape> => [
  ellipse(x - 2, y - 4, 3, 4, C.white, 1),
  ellipse(x + 2, y - 4, 3, 4, C.white, 1),
  ellipse(x, y, 5, 3.6, C.yellow),
  path(`M${x - 1.5} ${y - 3.4} V${y + 3.4} M${x + 1.5} ${y - 3.4} V${y + 3.4}`, "none", 1.2),
  circle(x + 4.4, y - 0.8, 0.7, StoryInk, 0)
]

const flowerPatch = (ground: number): ReadonlyArray<SceneShape> => [rect(30, ground - 2, 40, 10, C.soil, 4)]

const snowman = (x: number, ground: number, stage: 0 | 1 | 2): ReadonlyArray<SceneShape> => {
  if (stage === 0) {
    return [circle(x, ground - 5, 6, C.white)]
  }
  const bottom = [circle(x, ground - 11, 12, C.white), circle(x, ground - 29, 8.5, C.white)]
  if (stage === 1) {
    return bottom
  }
  return [
    ...bottom,
    circle(x - 3, ground - 31, 1, StoryInk, 0),
    circle(x + 3, ground - 31, 1, StoryInk, 0),
    path(`M${x} ${ground - 28.5} L${x + 7} ${ground - 27} L${x} ${ground - 26.5} Z`, C.orange, 1),
    path(`M${x - 3} ${ground - 24} Q${x} ${ground - 22} ${x + 3} ${ground - 24}`, "none", 1),
    rect(x - 7, ground - 40, 14, 3, StoryInk, 1, 0),
    rect(x - 4.5, ground - 49, 9, 10, StoryInk, 1.5, 0),
    path(
      `M${x - 8} ${ground - 21} Q${x} ${ground - 18} ${x + 8} ${ground - 21} L${x + 9} ${ground - 17} L${x + 5} ${ground - 13} L${x + 4} ${ground - 18}`,
      C.red
    ),
    circle(x, ground - 14, 1.1, StoryInk, 0),
    circle(x, ground - 9, 1.1, StoryInk, 0),
    path(
      `M${x - 8} ${ground - 27} L${x - 18} ${ground - 34} M${x + 8} ${ground - 27} L${x + 18} ${ground - 34}`,
      "none",
      1.6
    )
  ]
}

const iceCream = (x: number, y: number, melt: 0 | 1 | 2): ReadonlyArray<SceneShape> => {
  const cone = path(`M${x - 5} ${y} L${x} ${y + 13} L${x + 5} ${y} Z`, C.cone)
  const grid = path(`M${x - 3} ${y + 3} L${x + 3} ${y + 3} M${x - 1.8} ${y + 7} L${x + 1.8} ${y + 7}`, "none", 0.8)
  if (melt === 2) {
    return []
  }
  const scoop = circle(x, y - 3.5, 5.6, C.pink)
  const drips =
    melt === 1
      ? [
          path(
            `M${x - 4.5} ${y - 1} q0 6 1.8 6 q1.8 0 1.2 -6 Z M${x + 2} ${y - 1} q0 8 1.6 8 q1.6 0 1.2 -8 Z`,
            C.pink,
            1
          )
        ]
      : []
  return [cone, grid, scoop, ...drips]
}

const umbrella = (x: number, y: number): ReadonlyArray<SceneShape> => [
  path(
    `M${x - 14} ${y} Q${x} ${y - 16} ${x + 14} ${y} Q${x + 7} ${y - 3} ${x} ${y} Q${x - 7} ${y - 3} ${x - 14} ${y} Z`,
    C.red
  ),
  path(`M${x} ${y} V${y + 14} q0 3 -3 3`, "none", 1.6)
]

const puddle = (x: number, y: number, w: number): SceneShape => ellipse(x, y, w, w * 0.22, C.water)

const splash = (x: number, y: number): SceneShape =>
  path(
    `M${x - 16} ${y - 2} l-5 -6 M${x - 12} ${y - 6} l-2 -9 M${x + 12} ${y - 6} l2 -9 M${x + 16} ${y - 2} l5 -6 M${x} ${y - 8} v-6`,
    "none",
    1.8
  )

const bowl = (x: number, y: number): ReadonlyArray<SceneShape> => [
  path(`M${x - 14} ${y - 10} Q${x - 13} ${y + 2} ${x} ${y + 2} Q${x + 13} ${y + 2} ${x + 14} ${y - 10} Z`, C.blue),
  ellipse(x, y - 10, 14, 3, C.cream),
  path(`M${x + 4} ${y - 11} L${x + 14} ${y - 26}`, "none", 2.4),
  ellipse(x + 3, y - 11, 3.4, 1.6, C.wood, 1)
]

const table = (x: number, y: number, w: number): ReadonlyArray<SceneShape> => [
  rect(x - w / 2, y, w, 4, C.wood, 1.5),
  rect(x - w / 2 + 3, y + 4, 3, 18, C.wood, 1),
  rect(x + w / 2 - 6, y + 4, 3, 18, C.wood, 1)
]

const cake = (x: number, y: number, candles: boolean, lit: boolean, slice = false): ReadonlyArray<SceneShape> => [
  ellipse(x, y + 1, 19, 3.2, C.white),
  slice
    ? path(`M${x - 15} ${y - 14} H${x + 2} L${x + 2} ${y} H${x - 15} Z`, C.choc)
    : rect(x - 15, y - 14, 30, 14, C.choc, 2),
  slice
    ? path(`M${x - 15} ${y - 14} H${x + 2} V${y - 9} Q${x - 6} ${y - 6} ${x - 15} ${y - 9} Z`, C.pink)
    : path(
        `M${x - 15} ${y - 14} H${x + 15} V${y - 9} Q${x + 10} ${y - 5} ${x + 5} ${y - 9} Q${x} ${y - 5} ${x - 5} ${y - 9} Q${x - 10} ${y - 5} ${x - 15} ${y - 9} Z`,
        C.pink
      ),
  ...(candles
    ? [-7, 0, 7].flatMap((dx) => [
        rect(x + dx - 1.2, y - 22, 2.4, 8, dx === 0 ? C.blue : C.yellow, 0.6, 1),
        ...(lit ? [path(`M${x + dx} ${y - 28} q2.4 3 0 5 q-2.4 -2 0 -5 Z`, C.orange, 0.9)] : [])
      ])
    : [])
]

const oven = (x: number, y: number, glow: boolean): ReadonlyArray<SceneShape> => [
  rect(x - 20, y - 34, 40, 34, C.oven, 3),
  rect(x - 15, y - 25, 30, 18, glow ? C.night : C.cream, 2),
  circle(x - 12, y - 30, 1.6, C.red, 0.8),
  circle(x - 6, y - 30, 1.6, C.red, 0.8),
  rect(x - 9, y - 31, 18, 2, StoryInk, 1, 0)
]

const balloon = (x: number, y: number, fill: string, string: string): ReadonlyArray<SceneShape> => [
  path(string, "none", 1),
  ellipse(x, y, 7, 8.6, fill),
  path(`M${x - 1.4} ${y + 8.4} L${x + 1.4} ${y + 8.4} L${x} ${y + 10.4} Z`, fill, 0.9),
  path(`M${x - 3} ${y - 4} q1 -2 3 -2.4`, "none", 1)
]

const blocks = (x: number, ground: number, rows: ReadonlyArray<readonly [number, string]>): ReadonlyArray<SceneShape> =>
  rows.map(([dx, fill], index) => rect(x + dx - 6, ground - 10 * (index + 1), 12, 10, fill, 1.5))

const fallen = (ground: number): ReadonlyArray<SceneShape> => [
  path(`M55 ${ground} l10 -2 l2 10 l-10 2 Z`, C.red),
  path(`M70 ${ground - 1} l9 4 l-4 9 l-9 -4 Z`, C.blue),
  rect(80, ground - 9, 11, 10, C.yellow, 1.5),
  path(`M44 ${ground + 1} l8 -6 l6 8 l-8 6 Z`, C.mint),
  rect(60, ground - 13, 10, 10, C.purple, 1.5),
  path(`M50 ${ground - 18} l3 -3 M86 ${ground - 16} l2 -4 M74 ${ground - 20} v-4`, "none", 1.2)
]

const kite = (x: number, y: number, string: string): ReadonlyArray<SceneShape> => [
  path(string, "none", 0.9),
  path(`M${x} ${y - 10} L${x + 8} ${y} L${x} ${y + 12} L${x - 8} ${y} Z`, C.red),
  path(`M${x} ${y - 10} V${y + 12} M${x - 8} ${y} H${x + 8}`, "none", 1),
  path(`M${x} ${y + 12} q-3 4 0 6 q3 3 0 6`, "none", 1),
  path(`M${x - 2.4} ${y + 16} l4.8 2 M${x - 2.4} ${y + 21} l4.8 2`, "none", 1.4)
]

const beach = (): ReadonlyArray<SceneShape> => [
  rect(0, 0, 100, 100, C.sky, 0, 0),
  path("M0 60 H100 V74 Q75 70 50 74 T0 74 Z", C.sea, 0),
  path("M0 74 Q25 70 50 74 T100 74 V100 H0 Z", C.sand, 0),
  path("M0 60 H100 M0 74 Q25 70 50 74 T100 74", "none", 1.3)
]

const bucket = (x: number, y: number): ReadonlyArray<SceneShape> => [
  path(`M${x - 6} ${y - 10} L${x - 5} ${y} L${x + 5} ${y} L${x + 6} ${y - 10} Z`, C.mint),
  path(`M${x - 6} ${y - 10} Q${x} ${y - 18} ${x + 6} ${y - 10}`, "none", 1.2)
]

const sandcastle = (x: number, ground: number, flag: boolean, scale = 1): ReadonlyArray<SceneShape> => {
  const s = scale
  return [
    path(
      `M${x - 18 * s} ${ground} V${ground - 14 * s} H${x - 13 * s} V${ground - 18 * s} H${x - 9 * s} V${ground - 14 * s} H${x - 6 * s} V${ground - 24 * s} H${x - 3 * s} V${ground - 27 * s} H${x + 3 * s} V${ground - 24 * s} H${x + 6 * s} V${ground - 14 * s} H${x + 9 * s} V${ground - 18 * s} H${x + 13 * s} V${ground - 14 * s} H${x + 18 * s} V${ground} Z`,
      C.sand
    ),
    path(
      `M${x - 2.4 * s} ${ground} V${ground - 6 * s} Q${x} ${ground - 9 * s} ${x + 2.4 * s} ${ground - 6 * s} V${ground} Z`,
      C.choc,
      1
    ),
    ...(flag
      ? [
          path(
            `M${x} ${ground - 27 * s} V${ground - 38 * s} L${x + 8 * s} ${ground - 35 * s} L${x} ${ground - 32 * s}`,
            C.red,
            1.2
          )
        ]
      : [])
  ]
}

const wave = (): ReadonlyArray<SceneShape> => [
  path("M30 74 Q40 40 66 44 Q86 48 84 62 Q76 54 68 60 Q74 64 70 74 Z", C.sea),
  path("M66 44 Q82 46 84 62", "none", 1),
  path("M40 58 q6 -4 10 0 M50 66 q6 -4 10 0", "none", 1.2)
]

const lump = (x: number, ground: number): SceneShape =>
  path(
    `M${x - 20} ${ground} Q${x - 10} ${ground - 7} ${x} ${ground - 6} Q${x + 12} ${ground - 7} ${x + 20} ${ground} Z`,
    C.sand
  )

const ground = 78

const StoryIds = [
  "snowman",
  "paint-spill",
  "ice-cream",
  "rain-puddle",
  "seed",
  "cake",
  "balloon",
  "block-tower",
  "kite",
  "sandcastle"
] as const
type StoryId = (typeof StoryIds)[number]

export interface StoryArt {
  readonly id: StoryId
  readonly kind: StoryKind
  readonly panels: ReadonlyArray<ReadonlyArray<SceneShape>>
}

const winter = (): ReadonlyArray<SceneShape> => outdoors(C.snowSky, C.snow)

export const Stories: Arr.NonEmptyReadonlyArray<StoryArt> = [
  {
    id: "snowman",
    kind: "everyday",
    panels: [
      [
        ...winter(),
        cloud(24, 18),
        ...snowman(62, ground, 0),
        ...kid(34, ground + 2, "happy", { shirt: C.red, pose: "reach" })
      ],
      [
        ...winter(),
        cloud(70, 16),
        ...snowman(60, ground, 1),
        ...kid(30, ground + 2, "surprised", { shirt: C.red, pose: "up" })
      ],
      [
        ...winter(),
        ...sun(82, 16),
        ...snowman(60, ground, 2),
        ...kid(28, ground + 2, "proud", { shirt: C.red, pose: "up" })
      ]
    ]
  },
  {
    id: "paint-spill",
    kind: "cause",
    panels: [
      [
        ...indoors(),
        ...paintPot(62, ground - 4, C.blue),
        ...ball(84, ground + 4),
        ...kid(42, ground + 4, "happy", { shirt: C.yellow, hair: C.hairDark, pose: "hold" })
      ],
      [
        ...indoors(),
        ...kid(40, ground + 4, "surprised", { shirt: C.yellow, hair: C.hairDark, pose: "up" }),
        ...ball(50, ground + 4),
        path("M60 40 l3 -4 M66 44 l5 -2", "none", 1.4),
        ...paintPot(64, 52, C.blue, 4)
      ],
      [
        ...indoors(),
        splat(56, ground + 8, C.blue, 1.5),
        ...paintPot(78, ground + 6, C.blue, -3),
        ...kid(36, ground + 4, "surprised", { shirt: C.yellow, hair: C.hairDark, pose: "down" }),
        circle(32, 58, 2, C.blue, 0.8),
        circle(41, 64, 1.6, C.blue, 0.8)
      ]
    ]
  },
  {
    id: "ice-cream",
    kind: "cause",
    panels: [
      [
        ...outdoors(),
        ...sun(80, 18, 7),
        ...kid(44, ground + 2, "happy", { shirt: C.mint, hair: C.hairGold, pose: "hold" }),
        ...iceCream(58, ground - 20, 0)
      ],
      [
        ...outdoors(),
        ...sun(78, 20, 11),
        ...kid(44, ground + 2, "surprised", { shirt: C.mint, hair: C.hairGold, pose: "hold" }),
        ...iceCream(58, ground - 20, 1),
        path("M72 34 l-4 3 M70 44 l-5 1", "none", 1.3)
      ],
      [
        ...outdoors(),
        ...sun(78, 20, 11),
        ...kid(40, ground + 2, "sad", { shirt: C.mint, hair: C.hairGold, pose: "down" }),
        splat(64, ground + 8, C.pink, 0.7),
        path(`M61 ${ground + 4} L66 ${ground - 6} L70 ${ground + 4} Z`, C.cone)
      ]
    ]
  },
  {
    id: "rain-puddle",
    kind: "cause",
    panels: [
      [
        ...outdoors(C.grey),
        cloud(34, 16, C.grey),
        cloud(70, 20, C.grey),
        rain(34, 26),
        rain(70, 30),
        ...umbrella(44, 40),
        ...kid(46, ground + 2, "calm", { shirt: C.yellow, skin: C.skinDeep, hair: C.hairDark, pose: "hold" })
      ],
      [...outdoors(), ...sun(80, 18, 7), cloud(30, 20), puddle(52, ground + 8, 20)],
      [
        ...outdoors(),
        ...sun(80, 18, 7),
        puddle(52, ground + 8, 22),
        splash(52, ground + 4),
        ...kid(52, ground - 4, "proud", { shirt: C.yellow, skin: C.skinDeep, hair: C.hairDark, pose: "up" })
      ]
    ]
  },
  {
    id: "seed",
    kind: "everyday",
    panels: [
      [
        ...outdoors(),
        ...sun(18, 18, 7),
        ...flowerPatch(ground),
        ...plant(50, ground, 0),
        ...kid(76, ground + 6, "happy", { shirt: C.purple, pose: "reach" })
      ],
      [...outdoors(), cloud(50, 16), rain(50, 26), ...flowerPatch(ground), ...plant(50, ground, 1)],
      [...outdoors(), ...sun(80, 18, 7), ...flowerPatch(ground), ...plant(50, ground, 2)],
      [
        ...outdoors(),
        ...sun(80, 18, 7),
        ...flowerPatch(ground),
        ...plant(50, ground, 3),
        ...bee(70, 36),
        path("M76 40 q6 4 10 -2", "none", 1)
      ]
    ]
  },
  {
    id: "cake",
    kind: "everyday",
    panels: [
      [
        ...indoors(),
        ...table(50, 66, 60),
        ...bowl(42, 66),
        circle(66, 63, 3.4, C.white, 1.2),
        circle(73, 63, 3.4, C.white, 1.2)
      ],
      [
        ...indoors(),
        ...oven(48, 96, true),
        path("M40 52 q2 -4 0 -8 M48 50 q2 -4 0 -8 M56 52 q2 -4 0 -8", "none", 1.2),
        ...kid(82, ground + 10, "calm", { shirt: C.blue, pose: "down" })
      ],
      [...indoors(), ...table(50, 66, 60), ...cake(50, 66, true, true)],
      [
        ...indoors(),
        ...table(40, 66, 50),
        ...cake(40, 66, false, false, true),
        ...kid(78, ground + 10, "proud", { shirt: C.blue, pose: "up" })
      ]
    ]
  },
  {
    id: "balloon",
    kind: "feelings",
    panels: [
      [
        ...outdoors(),
        ...sun(84, 16, 6),
        ...kid(42, ground + 2, "happy", { shirt: C.orange, pose: "reach" }),
        ...balloon(56, 26, C.red, "M54 47 Q55 40 56 36")
      ],
      [
        ...outdoors(),
        wind(14, 22),
        ...kid(40, ground + 2, "surprised", { shirt: C.orange, pose: "reach" }),
        ...balloon(70, 20, C.red, "M70 30 Q66 40 72 48")
      ],
      [
        ...outdoors(),
        ...kid(44, ground + 2, "sad", { shirt: C.orange, pose: "down" }),
        ...balloon(84, 12, C.red, "M84 22 Q82 26 85 30")
      ],
      [
        ...outdoors(),
        ...kid(32, ground + 2, "happy", { shirt: C.orange, pose: "reach" }),
        ...kid(66, ground + 2, "happy", { shirt: C.mint, hair: C.hairGold, skin: C.skinDeep, pose: "down" }),
        ...balloon(46, 28, C.blue, "M44 49 Q45 42 46 38")
      ]
    ]
  },
  {
    id: "block-tower",
    kind: "feelings",
    panels: [
      [
        ...indoors(),
        ...blocks(64, ground + 6, [
          [0, C.red],
          [0, C.blue],
          [0, C.yellow]
        ]),
        ...kid(34, ground + 6, "happy", { shirt: C.pink, hair: C.hairGold, pose: "hold" })
      ],
      [
        ...indoors(),
        ...blocks(64, ground + 6, [
          [0, C.red],
          [1, C.blue],
          [-1, C.yellow],
          [2, C.mint],
          [4, C.purple],
          [6, C.orange]
        ]),
        ...kid(34, ground + 6, "surprised", { shirt: C.pink, hair: C.hairGold, pose: "reach" })
      ],
      [
        ...indoors(),
        ...fallen(ground + 6),
        ...kid(30, ground + 6, "sad", { shirt: C.pink, hair: C.hairGold, pose: "down" })
      ],
      [
        ...indoors(),
        rect(54, ground - 4, 24, 10, C.red, 1.5),
        ...blocks(60, ground - 4, [
          [0, C.blue],
          [0, C.yellow]
        ]),
        ...blocks(72, ground - 4, [
          [0, C.mint],
          [0, C.purple]
        ]),
        rect(54, ground - 34, 24, 10, C.orange, 1.5),
        ...kid(30, ground + 6, "proud", { shirt: C.pink, hair: C.hairGold, pose: "up" })
      ]
    ]
  },
  {
    id: "kite",
    kind: "cause",
    panels: [
      [
        ...outdoors(),
        ...tree(84, ground - 2),
        ...kid(36, ground + 2, "calm", { shirt: C.blue, hair: C.hairDark, pose: "down" }),
        ...kite(56, ground - 2, "M44 70 Q50 74 54 74")
      ],
      [
        ...outdoors(),
        wind(8, 22),
        ...tree(84, ground - 2, 4),
        ...kid(36, ground + 2, "surprised", { shirt: C.blue, hair: C.hairDark, pose: "run" }),
        ...kite(58, 44, "M47 56 Q52 54 58 56")
      ],
      [
        ...outdoors(),
        wind(6, 50),
        ...tree(86, ground - 2, 4),
        ...kid(30, ground + 2, "happy", { shirt: C.blue, hair: C.hairDark, pose: "reach" }),
        ...kite(58, 18, "M42 48 Q48 30 58 30")
      ],
      [
        ...outdoors(),
        ...tree(64, ground - 2),
        ...kite(66, 40, "M66 52 Q60 60 52 66"),
        ...kid(28, ground + 2, "sad", { shirt: C.blue, hair: C.hairDark, pose: "down" })
      ],
      [
        ...outdoors(),
        ...sun(14, 16, 6),
        ...tree(80, ground - 2),
        ...kid(30, ground + 2, "proud", { shirt: C.blue, hair: C.hairDark, pose: "reach" }),
        ...kid(54, ground + 2, "happy", { shirt: C.purple, hair: C.hairGold, pose: "up" }),
        ...kite(44, 18, "M42 48 Q40 34 44 30")
      ]
    ]
  },
  {
    id: "sandcastle",
    kind: "feelings",
    panels: [
      [
        ...beach(),
        ...sun(82, 16, 6),
        ...bucket(60, ground + 8),
        ...kid(38, ground + 6, "happy", { shirt: C.red, skin: C.skinDeep, pose: "hold" })
      ],
      [
        ...beach(),
        ...sun(82, 16, 6),
        ...sandcastle(62, ground + 8, true),
        ...kid(30, ground + 6, "proud", { shirt: C.red, skin: C.skinDeep, pose: "up" })
      ],
      [
        ...beach(),
        ...wave(),
        ...sandcastle(62, ground + 8, true),
        ...kid(20, ground + 6, "surprised", { shirt: C.red, skin: C.skinDeep, pose: "up" })
      ],
      [
        ...beach(),
        lump(62, ground + 8),
        path("M60 70 l4 -10 l2 6", "none", 1.2),
        ...kid(30, ground + 6, "sad", { shirt: C.red, skin: C.skinDeep, pose: "down" })
      ],
      [
        ...beach(),
        ...sun(82, 16, 6),
        ...sandcastle(30, ground + 12, true, 1.1),
        ...bucket(56, ground + 12),
        ...kid(74, ground + 12, "proud", { shirt: C.red, skin: C.skinDeep, pose: "up" })
      ]
    ]
  }
]

export const StoryInfos: ReadonlyArray<StoryInfo> = Stories.map((story) => ({
  id: story.id,
  kind: story.kind,
  panels: story.panels.length
}))

export const findStory = (id: string): StoryArt => Stories.find((story) => story.id === id) ?? Stories[0]
