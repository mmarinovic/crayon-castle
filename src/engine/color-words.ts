import { AppConfig } from "../config.ts"
import { ColorWordIds } from "../constants/color-names.ts"
import type { ColorWord } from "../constants/color-names.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.colorWords

export interface ColorWordsLevel {
  readonly choices: number
  readonly pool: number
}

export interface ColorWordsRound {
  readonly target: ColorWord
  readonly choices: ReadonlyArray<ColorWord>
}

export const colorWordsLevel = (level: number): ColorWordsLevel => levelAt(Config.levels, level)

export const otherLanguage = <L extends string>(language: L, languages: ReadonlyArray<L>): L =>
  languages.find((code) => code !== language) ?? language

export const makeColorWordsRound = (level: number, seed: number, recent: ReadonlyArray<ColorWord>): ColorWordsRound => {
  const spec = colorWordsLevel(level)
  const random = seededRandom(seed)
  const pool = ColorWordIds.slice(0, Math.max(2, spec.pool))
  const target = shuffle(notRecent(pool, recent, Config.avoidRecent), random)[0] ?? "red"
  const others = shuffle(
    pool.filter((color) => color !== target),
    random
  ).slice(0, Math.max(1, spec.choices - 1))
  return { target, choices: shuffle([target, ...others], random) }
}

export const isTarget = (round: ColorWordsRound, color: ColorWord): boolean => round.target === color
