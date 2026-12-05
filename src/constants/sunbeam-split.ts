import { Blue, East, Green, North, Red, South, West, White } from "../engine/sunbeam-split.ts"
import type { Board } from "../engine/sunbeam-split.ts"
import { Ink } from "./brand.ts"

export const SunbeamLight = {
  0: "#1d1845",
  1: "#ff4b5c",
  2: "#3dff7a",
  3: "#ffe94d",
  4: "#4d7bff",
  5: "#ff4dff",
  6: "#4df4ff",
  7: "#ffffff"
} as const satisfies Record<number, string>

const LightOrder: ReadonlyArray<string> = Object.values(SunbeamLight)

export const lightColor = (light: number): string => LightOrder[light & 7] ?? SunbeamLight[7]

export const SunbeamStage = {
  velvet: "#1b1640",
  velvetEdge: "#0f0b29",
  dot: "#3a3270",
  glow: "#6a5cff",
  silver: "#e7ecff",
  silverEdge: "#8f99c9",
  wood: "#c98a4b",
  woodDark: "#8a5a2b",
  stone: "#5b5390",
  stoneDark: "#3c3570",
  lampBody: "#f7f3ff",
  lampEdge: Ink,
  glass: "#ffffff",
  gemIdle: "#2c2660",
  ink: Ink
} as const

const L = (x: number, y: number, dir: 0 | 1 | 2 | 3, color: number) => ({ kind: "lamp" as const, x, y, dir, color })
const M = (x: number, y: number, start: number) => ({ kind: "mirror" as const, x, y, start })
const S = (x: number, y: number, start: number) => ({ kind: "splitter" as const, x, y, start })
const F = (x: number, y: number, options: ReadonlyArray<number>, start: number) => ({
  kind: "filter" as const,
  x,
  y,
  options,
  start
})
const B = (x: number, y: number, start: number) => ({ kind: "shutter" as const, x, y, start })
const P = (x: number, y: number) => ({ kind: "prism" as const, x, y })
const W = (x: number, y: number) => ({ kind: "wall" as const, x, y })
const G = (x: number, y: number, color: number) => ({ kind: "gem" as const, x, y, color })

const Primary = [Red, Green, Blue]

export const SunbeamLevels: ReadonlyArray<ReadonlyArray<Board>> = [
  [
    { cols: 5, rows: 4, pieces: [L(0, 2, East, White), M(3, 2, 1), G(3, 0, White)] },
    { cols: 5, rows: 4, pieces: [L(0, 1, East, Red), M(3, 1, 0), G(3, 3, Red)] }
  ],
  [
    { cols: 5, rows: 4, pieces: [L(0, 1, East, White), F(2, 1, Primary, 0), G(4, 1, Green)] },
    { cols: 5, rows: 4, pieces: [L(0, 2, East, White), F(2, 2, Primary, 1), G(4, 2, Red)] }
  ],
  [
    { cols: 6, rows: 4, pieces: [L(0, 3, East, White), M(4, 3, 1), F(4, 1, Primary, 2), G(4, 0, Red), W(2, 1)] },
    { cols: 6, rows: 4, pieces: [L(1, 0, South, White), M(1, 3, 0), F(3, 3, Primary, 0), G(5, 3, Blue), W(3, 1)] }
  ],
  [
    {
      cols: 6,
      rows: 5,
      pieces: [L(0, 1, East, White), M(4, 1, 0), F(4, 3, Primary, 1), G(4, 4, Red), W(2, 3)]
    },
    {
      cols: 6,
      rows: 5,
      pieces: [L(0, 0, East, Blue), M(3, 0, 0), M(3, 4, 0), G(0, 4, Blue), W(1, 2), W(5, 2)]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 0, South, Red), M(0, 1, 0), L(2, 4, East, Green), M(6, 4, 1), G(6, 1, Red | Green), W(3, 2)]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 1, East, Red), S(3, 1, 1), L(3, 4, North, Blue), G(6, 1, Red | Blue), W(1, 3)]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 1, East, Red), L(0, 3, East, Green), B(3, 1, 0), M(6, 3, 1), G(6, 1, Green), W(3, 4)]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 2, East, Blue), L(3, 0, South, Green), M(3, 2, 0), B(5, 2, 0), G(6, 2, Green), W(1, 4)]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 0, East, Red),
        L(0, 4, East, Green),
        L(6, 2, West, Blue),
        M(3, 0, 0),
        M(3, 4, 1),
        G(3, 2, White),
        W(1, 2)
      ]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 2, East, White),
        S(2, 2, 1),
        F(2, 1, Primary, 0),
        G(2, 0, Blue),
        F(4, 2, Primary, 2),
        G(6, 2, Red),
        W(4, 4)
      ]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 1, East, Red),
        L(0, 3, East, Green),
        L(6, 4, North, Blue),
        S(4, 1, 1),
        M(4, 0, 1),
        M(5, 3, 1),
        G(5, 0, Red | Green),
        G(6, 1, Red | Blue),
        B(2, 3, 1),
        W(2, 0)
      ]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 0, East, White),
        F(2, 0, [Red | Green, Green | Blue, Red | Blue], 0),
        M(5, 0, 0),
        S(5, 2, 0),
        G(5, 4, Green | Blue),
        G(2, 2, Green | Blue),
        W(3, 4)
      ]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 2, East, White), P(2, 2), M(2, 0, 1), M(6, 2, 1), M(2, 4, 0), G(6, 0, Red | Green), G(6, 4, Blue)]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [L(0, 2, East, White), P(3, 2), M(3, 0, 0), M(3, 4, 1), G(0, 0, Red), G(6, 2, Green), G(0, 4, Blue)]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 2, East, White),
        S(1, 2, 1),
        M(1, 0, 1),
        P(3, 2),
        M(3, 4, 0),
        M(6, 4, 1),
        G(6, 0, White),
        G(6, 2, Green | Blue)
      ]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 2, East, White),
        P(2, 2),
        M(2, 0, 1),
        M(2, 4, 0),
        F(5, 0, [Red, Red | Blue], 0),
        M(6, 0, 0),
        M(6, 4, 1),
        G(6, 2, Red | Blue),
        W(4, 2)
      ]
    }
  ],
  [
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 2, East, White),
        P(2, 2),
        M(2, 0, 1),
        F(3, 0, [Red | Green, Green | Blue, Red | Blue], 1),
        S(4, 2, 1),
        M(2, 4, 0),
        M(6, 4, 1),
        G(4, 0, Red | Green),
        G(6, 2, Green | Blue)
      ]
    },
    {
      cols: 7,
      rows: 5,
      pieces: [
        L(0, 2, East, White),
        S(1, 2, 1),
        M(1, 0, 1),
        F(3, 0, [Red | Green, Green | Blue, Red | Blue], 1),
        P(4, 2),
        M(4, 4, 0),
        G(6, 0, Red | Green),
        G(6, 2, Green),
        G(6, 4, Blue),
        W(2, 4)
      ]
    }
  ]
]
