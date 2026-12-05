import { CraftFrames, TwinFrames } from "../constants/sneaky-shades.ts"
import { fromOklab, hexOfLinear, linearOf, oklabDistance, oklabToLinear, toOklab } from "./oklab.ts"
import type { Oklab } from "./oklab.ts"
import type { Outcome as StairOutcome } from "./staircase.ts"
import { seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

export type Outcome = "success" | "struggle" | "neutral"

export const StairOutcomes: Readonly<Record<Outcome, StairOutcome>> = {
  success: "clean",
  struggle: "struggled",
  neutral: "okay"
}

const levelValue = (values: ReadonlyArray<number>, level: number, first = 1): number =>
  values[clamp(level - first, 0, values.length - 1)] ?? values[0] ?? 0

export const inGamut = (color: Oklab): boolean =>
  oklabToLinear(color).every((channel) => channel >= -0.0005 && channel <= 1.0005)

const fitGamut = (color: Oklab): Oklab => {
  if (inGamut(color)) {
    return color
  }
  const l = clamp(color.l, 0.001, 0.999)
  let low = 0
  let high = 1
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2
    if (inGamut({ l, a: color.a * middle, b: color.b * middle })) {
      low = middle
    } else {
      high = middle
    }
  }
  return { l, a: color.a * low, b: color.b * low }
}

export const hexOfLab = (color: Oklab): string => fromOklab(fitGamut(color))

export const lch = (l: number, c: number, hueDegrees: number): Oklab => ({
  l,
  a: c * Math.cos((hueDegrees * Math.PI) / 180),
  b: c * Math.sin((hueDegrees * Math.PI) / 180)
})

export type Direction = "light" | "chroma" | "hue"

const unitStep = (base: Oklab, direction: Direction, random: Random): Oklab => {
  if (direction === "light") {
    return { l: 1, a: 0, b: 0 }
  }
  const c = Math.hypot(base.a, base.b)
  const ca = c === 0 ? 1 : base.a / c
  const cb = c === 0 ? 0 : base.b / c
  if (direction === "chroma") {
    return { l: 0, a: ca, b: cb }
  }
  const sign = random() < 0.5 ? -1 : 1
  return { l: 0, a: -cb * sign, b: ca * sign }
}

const shift = (base: Oklab, step: Oklab, amount: number): Oklab => ({
  l: base.l + step.l * amount,
  a: base.a + step.a * amount,
  b: base.b + step.b * amount
})

const directionFor = (level: number, random: Random): Direction =>
  level <= 3
    ? "light"
    : level <= 6
      ? random() < 0.5
        ? "light"
        : "chroma"
      : ((["light", "chroma", "hue"] as const)[Math.floor(random() * 3)] ?? "hue")

const pleasantBase = (random: Random): Oklab =>
  lch(0.58 + random() * 0.2, 0.06 + random() * 0.07, Math.floor(random() * 360))

export interface SpotRound {
  readonly base: string
  readonly odd: string
  readonly oddIndex: number
  readonly tiles: number
  readonly delta: number
  readonly direction: Direction
}

export const makeSpotRound = (
  seed: number,
  level: number,
  params: { readonly deltas: ReadonlyArray<number>; readonly tiles: ReadonlyArray<number> }
): SpotRound => {
  const random = seededRandom(seed)
  const delta = levelValue(params.deltas, level)
  const tiles = levelValue(params.tiles, level)
  const direction = directionFor(level, random)
  for (let attempt = 0; attempt < 40; attempt++) {
    const lab = pleasantBase(random)
    if (!inGamut(lab)) {
      continue
    }
    const step = unitStep(lab, direction, random)
    const sign = direction === "light" ? (lab.l > 0.66 ? -1 : 1) : random() < 0.5 && direction !== "chroma" ? -1 : 1
    const odd = shift(lab, step, delta * sign)
    if (!inGamut(odd)) {
      continue
    }
    const base = fromOklab(lab)
    const oddHex = fromOklab(odd)
    if (base === oddHex) {
      continue
    }
    return { base, odd: oddHex, oddIndex: Math.floor(random() * tiles), tiles, delta, direction }
  }
  const base = fromOklab(lch(0.62, 0.08, 220))
  return {
    base,
    odd: fromOklab(lch(0.62 + delta, 0.08, 220)),
    oddIndex: Math.floor(random() * tiles),
    tiles,
    delta,
    direction: "light"
  }
}

type Pattern = "plain" | "stripes" | "dots"

export interface VanishRound {
  readonly backdrop: string
  readonly direction: Direction
  readonly step: Oklab
  readonly target: number
  readonly start: number
  readonly span: number
  readonly tolerance: number
  readonly pattern: Pattern
  readonly patternColor: string
  readonly shape: "star" | "heart" | "circle" | "drop"
}

const Shapes = ["star", "heart", "circle", "drop"] as const

export const makeVanishRound = (
  seed: number,
  level: number,
  params: { readonly tolerances: ReadonlyArray<number>; readonly span: number }
): VanishRound => {
  const random = seededRandom(seed)
  const tolerance = levelValue(params.tolerances, level)
  const direction: Direction = level <= 4 ? "light" : level <= 8 ? "chroma" : "hue"
  let lab = lch(0.6, 0.1, 30)
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = lch(0.52 + random() * 0.18, 0.09 + random() * 0.05, Math.floor(random() * 360))
    if (inGamut(candidate)) {
      lab = candidate
      break
    }
  }
  const step = unitStep(lab, direction, random)
  const target = 0.35 + random() * 0.3
  const away = random() < 0.5 ? 0.04 + random() * 0.1 : 0.86 + random() * 0.1
  const pattern: Pattern = level >= 8 ? "dots" : level >= 4 ? "stripes" : "plain"
  return {
    backdrop: fromOklab(lab),
    direction,
    step,
    target,
    start: away,
    span: params.span * (direction === "light" ? 1 : 0.6),
    tolerance,
    pattern,
    patternColor: hexOfLab(shift(lab, { l: 1, a: 0, b: 0 }, tolerance * 1.4 * (lab.l > 0.6 ? -1 : 1))),
    shape: Shapes[Math.floor(random() * Shapes.length)] ?? "star"
  }
}

export const vanishColor = (round: VanishRound, dial: number): string => {
  const base = toOklab(round.backdrop)
  return hexOfLab(shift(base, round.step, (dial - round.target) * round.span))
}

export const vanishEnd = (round: VanishRound, end: 0 | 1): string => vanishColor(round, end)

export const vanishGap = (round: VanishRound, dial: number): number =>
  oklabDistance(vanishColor(round, dial), round.backdrop)

export const isVanished = (round: VanishRound, dial: number): boolean => vanishGap(round, dial) <= round.tolerance

const perceived = (center: string, surround: string, pull: number): Oklab => {
  const c = toOklab(center)
  const s = toOklab(surround)
  return { l: c.l + (c.l - s.l) * pull, a: c.a + (c.a - s.a) * pull, b: c.b + (c.b - s.b) * pull }
}

export const illusionStrength = (center: string, left: string, right: string, pull: number): number => {
  const one = perceived(center, left, pull)
  const two = perceived(center, right, pull)
  return Math.hypot(one.l - two.l, one.a - two.a, one.b - two.b)
}

export interface TwinsRound {
  readonly frames: readonly [string, string]
  readonly centers: readonly [string, string]
  readonly same: boolean
}

export const makeTwinsRound = (
  seed: number,
  level: number,
  params: { readonly deltas: ReadonlyArray<number>; readonly from: number }
): TwinsRound => {
  const random = seededRandom(seed)
  const frames = TwinFrames[Math.floor(random() * TwinFrames.length)] ?? ["#ffe14d", "#2b2a6b"]
  const swap = random() < 0.5
  const ordered: readonly [string, string] = swap ? [frames[1], frames[0]] : frames
  const center = lch(0.6 + random() * 0.06, 0.02 + random() * 0.03, Math.floor(random() * 360))
  const same = random() < 0.5
  if (same) {
    const hex = fromOklab(center)
    return { frames: ordered, centers: [hex, hex], same }
  }
  const delta = levelValue(params.deltas, level, params.from)
  const lightFirst = toOklab(ordered[0]).l > toOklab(ordered[1]).l
  const toward = (index: 0 | 1): number => {
    const onLight = (index === 0) === lightFirst
    return onLight ? delta / 2 : -delta / 2
  }
  return {
    frames: ordered,
    centers: [hexOfLab({ ...center, l: center.l + toward(0) }), hexOfLab({ ...center, l: center.l + toward(1) })],
    same
  }
}

export type Light = readonly [number, number, number]

export const WarmLamp: Light = [1, 0.74, 0.44]
export const CoolLamp: Light = [0.46, 0.66, 1]

export const underLight = (hex: string, light: Light): string => {
  const [r, g, b] = linearOf(hex)
  return hexOfLinear([r * light[0], g * light[1], b * light[2]])
}

export interface LampRound {
  readonly paint: string
  readonly choices: ReadonlyArray<string>
  readonly answer: number
  readonly lure: number
}

export const makeLampRound = (
  seed: number,
  level: number,
  params: { readonly choices: ReadonlyArray<number>; readonly from: number }
): LampRound => {
  const random = seededRandom(seed)
  const count = levelValue(params.choices, level, params.from)
  let paint = fromOklab(lch(0.68, 0.1, 140))
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = lch(0.62 + random() * 0.14, 0.08 + random() * 0.06, Math.floor(random() * 360))
    if (inGamut(candidate)) {
      paint = fromOklab(candidate)
      break
    }
  }
  const [r, g, b] = linearOf(paint)
  const lure = hexOfLinear([
    (r * WarmLamp[0]) / CoolLamp[0],
    (g * WarmLamp[1]) / CoolLamp[1],
    (b * WarmLamp[2]) / CoolLamp[2]
  ])
  const extras = [35, -35, 70, -70].map((turn) => {
    const lab = toOklab(paint)
    const c = Math.hypot(lab.a, lab.b)
    const hue = Math.atan2(lab.b, lab.a) + (turn * Math.PI) / 180
    return hexOfLab({ l: lab.l + (turn > 0 ? 0.05 : -0.05), a: c * Math.cos(hue), b: c * Math.sin(hue) })
  })
  const pool = [paint, lure, ...extras].slice(0, Math.max(2, count))
  const order = shuffle(
    pool.map((_, index) => index),
    random
  )
  const choices = order.map((index) => pool[index] ?? paint)
  return { paint, choices, answer: order.indexOf(0), lure: order.indexOf(1) }
}

export interface CraftRound {
  readonly center: string
  readonly goal: number
  readonly palette: ReadonlyArray<string>
}

export const makeCraftRound = (
  seed: number,
  level: number,
  params: { readonly goals: ReadonlyArray<number>; readonly from: number }
): CraftRound => {
  const random = seededRandom(seed)
  return {
    center: fromOklab(lch(0.6 + random() * 0.05, 0.015 + random() * 0.02, Math.floor(random() * 360))),
    goal: levelValue(params.goals, level, params.from),
    palette: shuffle(CraftFrames, random)
  }
}

export const bestFrameFor = (palette: ReadonlyArray<string>, center: string, other: string, pull: number): string =>
  palette.reduce(
    (best, candidate) =>
      illusionStrength(center, candidate, other, pull) > illusionStrength(center, best, other, pull) ? candidate : best,
    palette[0] ?? "#ffffff"
  )

export const RoundKinds = ["spot", "vanish", "twins", "lamp", "craft"] as const
export type RoundKind = (typeof RoundKinds)[number]

export const kindsAt = (
  level: number,
  from: { readonly twins: number; readonly lamp: number; readonly craft: number }
): Array<RoundKind> =>
  RoundKinds.filter(
    (kind) =>
      (kind !== "twins" || level >= from.twins) &&
      (kind !== "lamp" || level >= from.lamp) &&
      (kind !== "craft" || level >= from.craft)
  )

export const kindFor = (kinds: ReadonlyArray<RoundKind>, round: number, seed: number): RoundKind => {
  const order = shuffle(kinds, seededRandom(seed + Math.floor(round / Math.max(1, kinds.length))))
  return order[round % order.length] ?? "spot"
}

export const sessionStars = (outcomes: ReadonlyArray<Outcome>): number => {
  const wins = outcomes.filter((outcome) => outcome !== "struggle").length
  return outcomes.length === 0 ? 0 : wins >= outcomes.length - 1 ? 3 : wins >= outcomes.length / 2 ? 2 : 1
}

export type ShadeRound =
  | { readonly kind: "spot"; readonly round: SpotRound }
  | { readonly kind: "vanish"; readonly round: VanishRound }
  | { readonly kind: "twins"; readonly round: TwinsRound }
  | { readonly kind: "lamp"; readonly round: LampRound }
  | { readonly kind: "craft"; readonly round: CraftRound }

export interface ShadeRules {
  readonly spotDelta: ReadonlyArray<number>
  readonly spotTiles: ReadonlyArray<number>
  readonly vanishTolerance: ReadonlyArray<number>
  readonly vanishSpan: number
  readonly twinsFrom: number
  readonly twinsDelta: ReadonlyArray<number>
  readonly lampFrom: number
  readonly lampChoices: ReadonlyArray<number>
  readonly craftFrom: number
  readonly craftGoal: ReadonlyArray<number>
  readonly roundSeedStep: number
}

export const roundKindOf = (
  trick: RoundKind | "mix",
  level: number,
  round: number,
  seed: number,
  rules: ShadeRules
): RoundKind =>
  trick === "mix"
    ? kindFor(kindsAt(level, { twins: rules.twinsFrom, lamp: rules.lampFrom, craft: rules.craftFrom }), round, seed)
    : trick

export const roundSeed = (seed: number, round: number, rules: ShadeRules): number =>
  (seed + round * rules.roundSeedStep) >>> 0

export const makeShadeRound = (kind: RoundKind, seed: number, level: number, rules: ShadeRules): ShadeRound => {
  switch (kind) {
    case "spot":
      return { kind, round: makeSpotRound(seed, level, { deltas: rules.spotDelta, tiles: rules.spotTiles }) }
    case "vanish":
      return {
        kind,
        round: makeVanishRound(seed, level, { tolerances: rules.vanishTolerance, span: rules.vanishSpan })
      }
    case "twins":
      return { kind, round: makeTwinsRound(seed, level, { deltas: rules.twinsDelta, from: rules.twinsFrom }) }
    case "lamp":
      return { kind, round: makeLampRound(seed, level, { choices: rules.lampChoices, from: rules.lampFrom }) }
    case "craft":
      return { kind, round: makeCraftRound(seed, level, { goals: rules.craftGoal, from: rules.craftFrom }) }
  }
}

export const startDial = (current: ShadeRound): number => (current.kind === "vanish" ? current.round.start : 0.5)

export const waitsForNext = (kind: RoundKind): boolean => kind === "twins" || kind === "lamp" || kind === "craft"

export const paintFrame = (
  frames: ReadonlyArray<string>,
  side: number,
  color: string,
  fallback: string
): readonly [string, string] => [
  side === 0 ? color : (frames[0] ?? fallback),
  side === 1 ? color : (frames[1] ?? fallback)
]

export const spotOutcome = (misses: number, hinted: boolean): Outcome =>
  misses === 0 && !hinted ? "success" : "struggle"

export const vanishOutcome = (tries: number, hinted: boolean, cleanTries: number): Outcome =>
  tries <= cleanTries && !hinted ? "success" : "struggle"

export const craftOutcome = (tries: number, hinted: boolean, cleanTries: number): Outcome =>
  tries <= cleanTries && !hinted ? "success" : "neutral"
