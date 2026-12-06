import { AppConfig } from "../config.ts"
import { LetterColorIds } from "../constants/color-names.ts"
import type { LetterColor } from "../constants/color-names.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.letterPaint

export interface LetterPaintLevel {
  readonly crayons: number
  readonly lowercase: boolean
}

export interface LetterWord {
  readonly color: LetterColor
  readonly letter: string
}

export interface LetterRound {
  readonly letter: string
  readonly crayons: ReadonlyArray<LetterColor>
}

export const letterPaintLevel = (level: number): LetterPaintLevel => levelAt(Config.levels, level)

export const alphabetOf = (letters: string): ReadonlyArray<string> =>
  letters.split(/\s+/).filter((letter) => letter.length > 0)

export const firstLetter = (word: string, alphabet: ReadonlyArray<string>, locale: string): string => {
  const lower = word.trim().toLocaleLowerCase(locale)
  const matches = alphabet.filter((letter) => lower.startsWith(letter.toLocaleLowerCase(locale)))
  const longest = matches.reduce<string | null>(
    (best, letter) => (best === null || letter.length > best.length ? letter : best),
    null
  )
  return longest ?? (Array.from(lower)[0] ?? "").toLocaleUpperCase(locale)
}

export const letterWords = (
  words: Readonly<Record<LetterColor, string>>,
  alphabet: ReadonlyArray<string>,
  locale: string
): ReadonlyArray<LetterWord> =>
  LetterColorIds.map((color) => ({ color, letter: firstLetter(words[color], alphabet, locale) }))

export const paintableLetters = (
  words: ReadonlyArray<LetterWord>,
  alphabet: ReadonlyArray<string>
): ReadonlyArray<string> => alphabet.filter((letter) => words.some((word) => word.letter === letter))

export const makeLetterRound = (
  level: number,
  seed: number,
  words: ReadonlyArray<LetterWord>,
  alphabet: ReadonlyArray<string>,
  recent: ReadonlyArray<string>
): LetterRound => {
  const spec = letterPaintLevel(level)
  const random = seededRandom(seed)
  const letters = paintableLetters(words, alphabet)
  const letter = shuffle(notRecent(letters, recent, Config.avoidRecent), random)[0] ?? ""
  const answer = shuffle(
    words.filter((word) => word.letter === letter),
    random
  )[0]
  const others = shuffle(
    words.filter((word) => word.letter !== letter),
    random
  ).slice(0, Math.max(1, spec.crayons - 1))
  const crayons = [...(answer === undefined ? [] : [answer]), ...others].map((word) => word.color)
  return { letter, crayons: shuffle(crayons, random) }
}

export const startsWithLetter = (words: ReadonlyArray<LetterWord>, letter: string, color: LetterColor): boolean =>
  words.some((word) => word.color === color && word.letter === letter)

export const shownLetter = (letter: string, lowercase: boolean, locale: string): string =>
  lowercase ? letter.toLocaleLowerCase(locale) : letter
