import type { HexColor } from "../domain/coloring.ts"

export const PuppetKindIds = ["sock", "stick"] as const
export type PuppetKind = (typeof PuppetKindIds)[number]

export const PuppetColorIds = ["red", "orange", "green", "blue", "purple", "pink"] as const
export type PuppetColor = (typeof PuppetColorIds)[number]

export const PuppetInks: Readonly<Record<PuppetColor, HexColor>> = {
  red: "#EF5350",
  orange: "#FFA726",
  green: "#66BB6A",
  blue: "#42A5F5",
  purple: "#AB47BC",
  pink: "#F48FB1"
}

export const EyeIds = ["round", "sleepy", "googly", "stars"] as const
export type PuppetEyes = (typeof EyeIds)[number]

export const MouthIds = ["smile", "open", "tongue", "teeth"] as const
export type PuppetMouth = (typeof MouthIds)[number]

export const HairIds = ["none", "curly", "spiky", "yarn"] as const
export type PuppetHair = (typeof HairIds)[number]

export const HatIds = ["none", "crown", "party", "tophat", "bow"] as const
export type PuppetHat = (typeof HatIds)[number]

export const PuppetTrims = {
  stick: "#C68B59",
  face: "#FFE0B2",
  white: "#FFFFFF",
  pupil: "#2A2350",
  mouth: "#7A1F3D",
  tongue: "#FF8FAB",
  cheek: "#FF8FAB",
  hair: "#8D5A3B",
  yarn: "#FFCA28",
  crown: "#FFC83D",
  gem: "#E53935",
  party: "#3AA8F0",
  partyStripe: "#FFC83D",
  tophat: "#2A2350",
  band: "#E53935",
  bow: "#FF5C8A",
  curtain: "#C62828",
  curtainFold: "#A61F1F",
  stage: "#8D5A3B",
  backdrop: "#FFF4CC",
  star: "#FFC83D"
} as const

export const GreetingIds = ["hello", "friend", "dance", "color", "show"] as const
export type Greeting = (typeof GreetingIds)[number]
