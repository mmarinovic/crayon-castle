import { AppConfig } from "../config.ts"
import { OppositePoles } from "../constants/opposites.ts"
import type { OppositeKind, OppositePole } from "../constants/opposites.ts"
import { clamp } from "./geometry.ts"
import { mixOklab } from "./oklab.ts"
import { notRecent } from "./fresh-pick.ts"
import { seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.opposites

export interface OppositesLevel {
  readonly kinds: ReadonlyArray<OppositeKind>
  readonly gap: number
}

export interface OppositesRound {
  readonly kind: OppositeKind
  readonly ask: OppositePole
  readonly amounts: ReadonlyArray<number>
  readonly answer: number
}

export const oppositesLevel = (level: number): OppositesLevel => levelAt(Config.levels, level)

export const poleAmounts = (gap: number): readonly [number, number] => {
  const half = clamp(gap, 0, 1) / 2
  return [0.5 + half, 0.5 - half]
}

export const makeOppositesRound = (
  level: number,
  seed: number,
  recent: ReadonlyArray<OppositeKind>
): OppositesRound => {
  const spec = oppositesLevel(level)
  const random = seededRandom(seed)
  const kind = shuffle(notRecent(spec.kinds, recent, Config.avoidRecent), random)[0] ?? "size"
  const [high, low] = poleAmounts(spec.gap)
  const askHigh = random() < 0.5
  const amounts = shuffle([high, low], random)
  const wanted = askHigh ? high : low
  return {
    kind,
    ask: OppositePoles[kind][askHigh ? 0 : 1],
    amounts,
    answer: amounts.indexOf(wanted)
  }
}

export const isAnswer = (round: OppositesRound, index: number): boolean => round.answer === index

export const spanAt = (span: readonly [number, number], amount: number): number =>
  span[0] + (span[1] - span[0]) * clamp(amount, 0, 1)

export const shadeAt = (
  base: string,
  amount: number,
  light: string,
  dark: string,
  reach: { readonly light: number; readonly dark: number }
): string => {
  const t = clamp(amount, 0, 1)
  return t >= 0.5
    ? mixOklab(base, dark, (t - 0.5) * 2 * reach.dark)
    : mixOklab(base, light, (0.5 - t) * 2 * reach.light)
}
