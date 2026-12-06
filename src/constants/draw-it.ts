import { BrandGrape, BrandPink, BrandSky, BrandSun, Ink } from "./brand.ts"

export const DrawPromptIds = [
  "sun",
  "ball",
  "apple",
  "house",
  "fish",
  "tree",
  "cat",
  "car",
  "boat",
  "rocket",
  "butterfly",
  "castle"
] as const
export type DrawPromptId = (typeof DrawPromptIds)[number]

export interface DrawShape {
  readonly d: string
  readonly fill: string
}

export interface DrawPrompt {
  readonly id: DrawPromptId
  readonly level: number
  readonly art: ReadonlyArray<DrawShape>
}

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

const CardFills = {
  red: "#EF5350",
  green: "#66BB6A",
  brown: "#A1887F",
  orange: "#FFA726",
  wall: "#FFE0B2",
  gray: "#CFD8DC",
  white: "#FFFFFF",
  none: "none"
} as const

export const DrawPrompts: ReadonlyArray<DrawPrompt> = [
  {
    id: "sun",
    level: 1,
    art: [
      {
        d: "M50 10v14M50 76v14M10 50h14M76 50h14M22 22l10 10M68 68l10 10M78 22l-10 10M22 78l10-10",
        fill: CardFills.none
      },
      { d: circle(50, 50, 20), fill: BrandSun }
    ]
  },
  {
    id: "ball",
    level: 1,
    art: [
      { d: circle(50, 50, 32), fill: BrandPink },
      { d: "M18 50h64M50 18c-14 10-14 54 0 64", fill: CardFills.none }
    ]
  },
  {
    id: "apple",
    level: 1,
    art: [
      { d: "M50 32c-10-8-32-6-32 18c0 22 18 38 32 30c14 8 32-8 32-30c0-24-22-26-32-18z", fill: CardFills.red },
      { d: "M50 32c0-8 2-14 6-18", fill: CardFills.none },
      { d: "M56 22c6-8 16-8 20-4c-6 6-14 8-20 4z", fill: CardFills.green }
    ]
  },
  {
    id: "house",
    level: 2,
    art: [
      { d: "M24 46h52v40h-52z", fill: CardFills.wall },
      { d: "M16 48l34-30l34 30z", fill: CardFills.red },
      { d: "M44 64h12v22h-12z", fill: CardFills.brown },
      { d: "M29 56h10v10h-10z", fill: BrandSky }
    ]
  },
  {
    id: "fish",
    level: 2,
    art: [
      { d: "M72 50l16-14v28z", fill: CardFills.orange },
      { d: "M14 50c12-20 44-22 58 0c-14 22-46 20-58 0z", fill: CardFills.orange },
      { d: circle(30, 46, 3), fill: Ink }
    ]
  },
  {
    id: "tree",
    level: 2,
    art: [
      { d: "M44 58h12v30h-12z", fill: CardFills.brown },
      { d: "M50 12c18 0 30 12 30 28s-12 24-30 24s-30-8-30-24s12-28 30-28z", fill: CardFills.green }
    ]
  },
  {
    id: "cat",
    level: 3,
    art: [
      { d: "M26 46l-2-30l18 14h16l18-14l-2 30c4 22-10 36-24 36s-28-14-24-36z", fill: BrandSun },
      { d: `${circle(40, 50, 3)}${circle(60, 50, 3)}`, fill: Ink },
      { d: "M46 60h8l-4 5z", fill: BrandPink },
      { d: "M40 64l-18-2M40 68l-16 6M60 64l18-2M60 68l16 6", fill: CardFills.none }
    ]
  },
  {
    id: "car",
    level: 3,
    art: [
      { d: "M10 64v-14h14l10-16h30l10 16h16v14z", fill: CardFills.red },
      { d: "M38 38h24l7 12h-38z", fill: BrandSky },
      { d: `${circle(30, 66, 9)}${circle(70, 66, 9)}`, fill: CardFills.gray }
    ]
  },
  {
    id: "boat",
    level: 3,
    art: [
      { d: "M50 14v46h-32z", fill: CardFills.white },
      { d: "M50 14v48", fill: CardFills.none },
      { d: "M12 62h76l-12 18h-52z", fill: CardFills.brown },
      { d: "M8 88c8-4 12 4 20 0s12 4 20 0s12 4 20 0s12 4 20 0", fill: CardFills.none }
    ]
  },
  {
    id: "rocket",
    level: 4,
    art: [
      { d: "M42 72h16l-8 18z", fill: CardFills.orange },
      { d: "M36 56l-12 18h14zM64 56l12 18h-14z", fill: CardFills.red },
      { d: "M50 10c14 12 18 36 14 62h-28c-4-26 0-50 14-62z", fill: CardFills.gray },
      { d: circle(50, 40, 7), fill: BrandSky }
    ]
  },
  {
    id: "butterfly",
    level: 4,
    art: [
      { d: "M48 46c-8-22-34-34-36-14c-2 14 18 20 36 18zM52 46c8-22 34-34 36-14c2 14-18 20-36 18z", fill: BrandGrape },
      { d: "M48 54c-16 0-30 10-24 22c6 10 20 0 24-18zM52 54c16 0 30 10 24 22c-6 10-20 0-24-18z", fill: BrandPink },
      { d: "M46 30c0-4 8-4 8 0v44c0 4-8 4-8 0z", fill: CardFills.brown },
      { d: "M48 30c-4-8-8-12-12-14M52 30c4-8 8-12 12-14", fill: CardFills.none }
    ]
  },
  {
    id: "castle",
    level: 4,
    art: [
      { d: "M16 88v-52h10v8h8v-8h10v8h12v-8h10v8h8v-8h10v52z", fill: CardFills.gray },
      { d: "M42 88v-18c0-10 16-10 16 0v18z", fill: CardFills.brown },
      { d: "M30 36v-22l14 6l-14 6", fill: BrandPink }
    ]
  }
]

export const DrawCardColors = {
  card: "#FFFFFF",
  ink: Ink,
  frame: BrandSun
} as const
