import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { RainbowExtras, RainbowOrder } from "../constants/rainbow-maker.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.rainbowMaker

export interface RainbowLevel {
  readonly given: number
  readonly hint: boolean
  readonly extra: number
}

export interface Rainbow {
  readonly given: ReadonlyArray<number>
  readonly open: ReadonlyArray<number>
  readonly hint: boolean
  readonly crayons: ReadonlyArray<BasicColor>
}

export const rainbowLevel = (level: number): RainbowLevel => levelAt(Config.levels, level)

export const archColor = (arch: number): BasicColor => RainbowOrder[arch] ?? "red"

export const makeRainbow = (level: number, seed: number): Rainbow => {
  const spec = rainbowLevel(level)
  const random = seededRandom(seed)
  const arches = RainbowOrder.map((_, index) => index)
  const given = shuffle(arches, random)
    .slice(0, spec.given)
    .sort((a, b) => a - b)
  const open = arches.filter((arch) => !given.includes(arch))
  const extras = shuffle(RainbowExtras, random).slice(0, spec.extra)
  const crayons = shuffle([...open.map(archColor), ...extras], random)
  return { given, open, hint: spec.hint, crayons }
}

export const nextArch = (rainbow: Rainbow, done: number): number | null => rainbow.open[done] ?? null

export const fitsNext = (rainbow: Rainbow, done: number, color: string): boolean => {
  const arch = nextArch(rainbow, done)
  return arch !== null && archColor(arch) === color
}

export const isPainted = (rainbow: Rainbow, done: number, arch: number): boolean =>
  rainbow.given.includes(arch) || (rainbow.open.includes(arch) && rainbow.open.indexOf(arch) < done)

export const isRainbowDone = (rainbow: Rainbow, done: number): boolean => done >= rainbow.open.length
