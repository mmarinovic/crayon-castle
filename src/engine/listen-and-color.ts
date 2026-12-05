import { AppConfig } from "../config.ts"
import { BasicColorIds } from "../constants/basic-colors.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { ScenePartIds } from "../constants/listen-and-color.ts"
import type { ScenePart } from "../constants/listen-and-color.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.listenAndColor

export type ListenCue = "both" | "color" | "part" | "none"

export interface ListenLevel {
  readonly steps: number
  readonly crayons: number
  readonly cue: ListenCue
}

export interface ListenStep {
  readonly part: ScenePart
  readonly color: BasicColor
}

export interface ListenRound {
  readonly steps: ReadonlyArray<ListenStep>
  readonly crayons: ReadonlyArray<BasicColor>
  readonly cue: ListenCue
}

export const listenLevel = (level: number): ListenLevel => levelAt(Config.levels, level)

export const makeListenRound = (level: number, seed: number): ListenRound => {
  const spec = listenLevel(level)
  const random = seededRandom(seed)
  const parts = shuffle(ScenePartIds, random).slice(0, spec.steps)
  const colors = shuffle(BasicColorIds, random)
  const steps = parts.map((part, index) => ({ part, color: colors[index % colors.length] ?? "red" }))
  const used = steps.map((step) => step.color)
  const others = colors.filter((color) => !used.includes(color))
  const crayons = BasicColorIds.filter((color) =>
    [...used, ...others.slice(0, Math.max(0, spec.crayons - used.length))].includes(color)
  )
  return { steps, crayons, cue: spec.cue }
}

export type ListenTap = "fits" | "wrongPart" | "wrongColor"

export const judgeTap = (round: ListenRound, step: number, part: ScenePart, color: string): ListenTap => {
  const target = round.steps[step]
  if (target === undefined || target.part !== part) {
    return "wrongPart"
  }
  return target.color === color ? "fits" : "wrongColor"
}

export const paintedColor = (round: ListenRound, step: number, part: ScenePart): BasicColor | null =>
  round.steps.slice(0, step).find((done) => done.part === part)?.color ?? null

export const isListenDone = (round: ListenRound, step: number): boolean => step >= round.steps.length
