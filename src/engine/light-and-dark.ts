import { fromOklab, mixOklab, oklabDistance, toOklab } from "./oklab.ts"
import { seededRandom, shuffle } from "./random.ts"

export interface ShadeDrops {
  readonly white: number
  readonly black: number
}

export const NoShadeDrops: ShadeDrops = { white: 0, black: 0 }

export interface ShadePaints {
  readonly white: string
  readonly black: string
  readonly baseParts: number
}

export const lightness = (hex: string): number => toOklab(hex).l

export const tint = (base: string, amount: number, paints: ShadePaints): string => mixOklab(base, paints.white, amount)

export const shade = (base: string, amount: number, paints: ShadePaints): string => mixOklab(base, paints.black, amount)

export const paintJar = (base: string, drops: ShadeDrops, paints: ShadePaints): string => {
  const total = paints.baseParts + drops.white + drops.black
  const colors = [
    { lab: toOklab(base), weight: paints.baseParts / total },
    { lab: toOklab(paints.white), weight: drops.white / total },
    { lab: toOklab(paints.black), weight: drops.black / total }
  ]
  return fromOklab(
    colors.reduce(
      (sum, { lab, weight }) => ({ l: sum.l + lab.l * weight, a: sum.a + lab.a * weight, b: sum.b + lab.b * weight }),
      { l: 0, a: 0, b: 0 }
    )
  )
}

export const addShadeDrop = (drops: ShadeDrops, paint: keyof ShadeDrops, limit: number): ShadeDrops =>
  drops.white + drops.black >= limit ? drops : { ...drops, [paint]: drops[paint] + 1 }

export interface LadderRange {
  readonly lightest: number
  readonly darkest: number
}

const towards = (base: string, goal: number, paints: ShadePaints): string => {
  const baseL = lightness(base)
  const lighter = goal >= baseL
  const make = (amount: number) => (lighter ? tint(base, amount, paints) : shade(base, amount, paints))
  let low = 0
  let high = 1
  for (let round = 0; round < 24; round++) {
    const middle = (low + high) / 2
    const reached = lightness(make(middle))
    if (lighter ? reached < goal : reached > goal) {
      low = middle
    } else {
      high = middle
    }
  }
  return make((low + high) / 2)
}

export const ladder = (base: string, count: number, range: LadderRange, paints: ShadePaints): ReadonlyArray<string> =>
  Array.from({ length: count }, (_, index) => {
    const share = count === 1 ? 0.5 : index / (count - 1)
    return towards(base, range.lightest + (range.darkest - range.lightest) * share, paints)
  })

export const isLightToDark = (colors: ReadonlyArray<string>): boolean =>
  colors.every((color, index) => {
    const before = colors[index - 1]
    return before === undefined || lightness(before) > lightness(color)
  })

export const sortLightToDark = (colors: ReadonlyArray<string>): ReadonlyArray<string> =>
  [...colors].sort((one, two) => lightness(two) - lightness(one))

const rankOf = (colors: ReadonlyArray<string>, color: string): number => sortLightToDark(colors).indexOf(color)

export const fitsRung = (colors: ReadonlyArray<string>, color: string, rung: number): boolean =>
  rankOf(colors, color) === rung

export const pour = (
  jars: ReadonlyArray<string>,
  color: string,
  limit: number,
  sameDistance: number
): ReadonlyArray<string> =>
  jars.some((jar) => oklabDistance(jar, color) < sameDistance) || jars.length >= limit
    ? jars
    : sortLightToDark([...jars, color])

export type ShadeStep = keyof ShadeDrops | "empty"

export const nextShadeDrop = (
  drops: ShadeDrops,
  base: string,
  target: string,
  paints: ShadePaints,
  limit: number
): ShadeStep => {
  let best: { readonly drops: ShadeDrops; readonly distance: number; readonly size: number } | null = null
  for (let white = 0; white <= limit; white++) {
    for (let black = 0; white + black <= limit; black++) {
      const candidate = { white, black }
      const distance = oklabDistance(paintJar(base, candidate, paints), target)
      const size = white + black
      if (
        best === null ||
        distance < best.distance - 1e-6 ||
        (Math.abs(distance - best.distance) < 1e-6 && size < best.size)
      ) {
        best = { drops: candidate, distance, size }
      }
    }
  }
  if (best === null || best.drops.white < drops.white || best.drops.black < drops.black) {
    return "empty"
  }
  return best.drops.white - drops.white >= best.drops.black - drops.black ? "white" : "black"
}

export type ShadeMode = "make" | "order" | "match"

export const dropCount = (drops: ShadeDrops): number => drops.white + drops.black

export const seededPick = <A>(items: ReadonlyArray<A>, seed: number): A | undefined =>
  items[Math.floor(seededRandom(seed)() * items.length)]

export const trayOrder = (count: number, seed: number): ReadonlyArray<number> =>
  shuffle(
    Array.from({ length: count }, (_, index) => index),
    seededRandom(seed + 1)
  )

export const nextOpenRung = (count: number, placed: ReadonlyArray<number>): number | null =>
  Array.from({ length: count }, (_, index) => index).find((index) => !placed.includes(index)) ?? null

export type JarPlacement = "ignored" | "wrong" | "placed" | "finished"

export const placeJar = (
  rungs: ReadonlyArray<string>,
  placed: ReadonlyArray<number>,
  jar: number,
  rung: number
): JarPlacement => {
  if (placed.includes(jar)) {
    return "ignored"
  }
  const color = rungs[jar]
  if (color === undefined || !fitsRung(rungs, color, rung)) {
    return "wrong"
  }
  return placed.length + 1 >= rungs.length ? "finished" : "placed"
}

export interface MatchRules {
  readonly matchDistance: number
  readonly closeDistance: number
}

export type MatchFeeling = "solved" | "close" | "far"

export const matchFeeling = (drops: ShadeDrops, distance: number, rules: MatchRules): MatchFeeling =>
  distance < rules.matchDistance ? "solved" : dropCount(drops) > 0 && distance < rules.closeDistance ? "close" : "far"

export const fillsShelf = (before: number, after: number, goal: number): boolean => before < goal && after >= goal

export const shadeProgressId = (mode: ShadeMode, jarCount: number, round: number): string =>
  mode === "order" ? `order-${jarCount}` : mode === "match" ? `match-${round}` : "make"

export const isModeDone = (
  mode: ShadeMode,
  won: ReadonlyArray<string>,
  orderCounts: ReadonlyArray<number>,
  matchRounds: number
): boolean =>
  mode === "make"
    ? won.includes("make")
    : mode === "order"
      ? orderCounts.every((count) => won.includes(`order-${count}`))
      : Array.from({ length: matchRounds }, (_, index) => index).every((index) => won.includes(`match-${index}`))

export const firstOpenRound = (rounds: number, won: ReadonlyArray<string>): number =>
  Math.max(
    0,
    Array.from({ length: rounds }, (_, index) => index).findIndex((index) => !won.includes(`match-${index}`))
  )

export const firstOpenCount = (counts: readonly [number, ...Array<number>], won: ReadonlyArray<string>): number =>
  counts.find((count) => !won.includes(`order-${count}`)) ?? counts[0]

export const nextJarCount = (counts: ReadonlyArray<number>, current: number): number | undefined =>
  counts.find((count) => count > current)
