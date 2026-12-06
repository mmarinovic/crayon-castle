import type { HexColor } from "../domain/coloring.ts"
import { Ink } from "./brand.ts"

export const ShadeFamilies = ["red", "orange", "yellow", "green", "blue", "purple", "brown"] as const
export type ShadeFamily = (typeof ShadeFamilies)[number]

export const CopyShadeIds = [
  "red",
  "lightRed",
  "orange",
  "lightOrange",
  "yellow",
  "lightYellow",
  "green",
  "lightGreen",
  "blue",
  "lightBlue",
  "purple",
  "lightPurple",
  "brown",
  "lightBrown"
] as const
export type CopyShade = (typeof CopyShadeIds)[number]

export const FamilyShades: Readonly<Record<ShadeFamily, readonly [CopyShade, CopyShade]>> = {
  red: ["red", "lightRed"],
  orange: ["orange", "lightOrange"],
  yellow: ["yellow", "lightYellow"],
  green: ["green", "lightGreen"],
  blue: ["blue", "lightBlue"],
  purple: ["purple", "lightPurple"],
  brown: ["brown", "lightBrown"]
}

export const CopyInks: Readonly<Record<CopyShade, HexColor>> = {
  red: "#E53935",
  lightRed: "#FF8A80",
  orange: "#FB8C00",
  lightOrange: "#FFCC80",
  yellow: "#FDD835",
  lightYellow: "#FFF59D",
  green: "#43A047",
  lightGreen: "#C5E1A5",
  blue: "#1E88E5",
  lightBlue: "#90CAF9",
  purple: "#8E24AA",
  lightPurple: "#CE93D8",
  brown: "#8D6E63",
  lightBrown: "#D7CCC8"
}

export const CopyPictureIds = ["fish", "rocket", "flower"] as const
export type CopyPicture = (typeof CopyPictureIds)[number]

export interface CopyArea {
  readonly id: string
  readonly d: string
}

export interface CopyTrim {
  readonly d: string
  readonly fill: string
  readonly over: boolean
}

export interface CopyDrawing {
  readonly areas: ReadonlyArray<CopyArea>
  readonly draw: ReadonlyArray<string>
  readonly trims: ReadonlyArray<CopyTrim>
}

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

const petals = (turn: number): string =>
  [0, 1, 2]
    .map((index) => {
      const angle = ((index * 120 + turn) * Math.PI) / 180
      return circle(Math.round(100 + 21 * Math.sin(angle)), Math.round(48 - 21 * Math.cos(angle)), 13)
    })
    .join(" ")

const white = "#FFFFFF"

export const CopyDrawings: Readonly<Record<CopyPicture, CopyDrawing>> = {
  fish: {
    areas: [
      { id: "body", d: "M40 80C60 38 130 34 162 80C130 126 60 122 40 80z" },
      { id: "tail", d: "M50 80L12 46v68z" },
      { id: "topFin", d: "M78 52C86 22 118 20 130 50z" },
      { id: "bottomFin", d: "M84 108c2 22 24 30 38 14z" },
      {
        id: "stripe",
        d: "M84 48C76 64 76 96 84 112C91 114 98 114 104 114C96 96 96 64 104 46C97 45 90 46 84 48z"
      },
      {
        id: "band",
        d: "M118 50C111 66 111 94 118 110C123 109 128 107 132 104C126 90 126 70 132 56C128 53 123 51 118 50z"
      },
      { id: "cheek", d: circle(146, 94, 7) },
      { id: "bubble", d: circle(180, 36, 10) }
    ],
    draw: ["tail", "topFin", "bottomFin", "body", "stripe", "band", "cheek", "bubble"],
    trims: [
      { d: circle(148, 72, 8), fill: white, over: true },
      { d: circle(150, 72, 3.5), fill: Ink, over: true },
      { d: circle(168, 62, 5), fill: white, over: true }
    ]
  },
  rocket: {
    areas: [
      { id: "body", d: "M100 16C126 40 132 78 126 118H74C68 78 74 40 100 16z" },
      { id: "nose", d: "M100 16C110 25 117 36 121 48H79C83 36 90 25 100 16z" },
      { id: "window", d: circle(100, 76, 14) },
      { id: "finLeft", d: "M76 90L48 128L75 120z" },
      { id: "finRight", d: "M124 90L152 128L125 120z" },
      { id: "flame", d: "M82 116C82 136 92 148 100 156C108 148 118 136 118 116z" },
      { id: "band", d: "M76 98H124V110H76z" },
      { id: "planet", d: circle(162, 40, 14) }
    ],
    draw: ["flame", "finLeft", "finRight", "body", "nose", "band", "window", "planet"],
    trims: [
      { d: "M140 46c8-8 38-18 44-12", fill: "none", over: true },
      { d: circle(36, 34, 4), fill: "#FFE082", over: false },
      { d: circle(28, 120, 3), fill: "#FFE082", over: false }
    ]
  },
  flower: {
    areas: [
      { id: "pot", d: "M70 112H130L122 152H78z" },
      { id: "rim", d: "M62 100H138V114H62z" },
      { id: "leafLeft", d: "M98 90C84 92 70 86 64 72C80 68 94 76 98 90z" },
      { id: "leafRight", d: "M102 82C116 84 130 78 136 64C120 60 106 68 102 82z" },
      { id: "petalsBack", d: petals(60) },
      { id: "petalsFront", d: petals(0) },
      { id: "center", d: circle(100, 48, 11) },
      { id: "sun", d: circle(30, 30, 16) }
    ],
    draw: ["sun", "leafLeft", "leafRight", "petalsBack", "petalsFront", "center", "rim", "pot"],
    trims: [{ d: "M97 58h6v42h-6z", fill: "#43A047", over: false }]
  }
}
