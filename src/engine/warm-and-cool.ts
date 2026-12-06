import { Crayons } from "../constants/palette.ts"
import { BasicCoolColors, BasicWarmColors, SortItemKinds, TrickyColors } from "../constants/warm-and-cool.ts"
import type { SortItemKind } from "../constants/warm-and-cool.ts"
import { hexToRgb } from "./color.ts"
import { seededRandom, shuffle } from "./random.ts"

export type Side = "warm" | "cool"
export type Temperature = Side | "between" | "neutral"

export interface TemperatureBounds {
  readonly warmBelow: number
  readonly coolFrom: number
  readonly coolBelow: number
  readonly warmFrom: number
  readonly minSaturation: number
}

export interface HueAndSaturation {
  readonly hue: number
  readonly saturation: number
}

export const hueOf = (hex: string): HueAndSaturation => {
  const rgb = hexToRgb(hex)
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const chroma = max - min
  const light = (max + min) / 2
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * light - 1))
  if (chroma === 0) {
    return { hue: 0, saturation: 0 }
  }
  const raw = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4
  return { hue: (raw * 60 + 360) % 360, saturation }
}

export const temperatureOf = (hex: string, bounds: TemperatureBounds): Temperature => {
  const { hue, saturation } = hueOf(hex)
  if (saturation < bounds.minSaturation) {
    return "neutral"
  }
  if (hue < bounds.warmBelow || hue >= bounds.warmFrom) {
    return "warm"
  }
  if (hue >= bounds.coolFrom && hue < bounds.coolBelow) {
    return "cool"
  }
  return "between"
}

const hueGap = (one: number, two: number): number => {
  const gap = Math.abs(one - two) % 360
  return gap > 180 ? 360 - gap : gap
}

const WarmCenter = 30
const CoolCenter = 210

export const nearestSide = (hex: string): Side => {
  const { hue } = hueOf(hex)
  return hueGap(hue, WarmCenter) <= hueGap(hue, CoolCenter) ? "warm" : "cool"
}

export const fitsSide = (hex: string, side: Side, lenient: boolean, bounds: TemperatureBounds): boolean => {
  const temperature = temperatureOf(hex, bounds)
  if (temperature === "warm" || temperature === "cool") {
    return temperature === side
  }
  return lenient || nearestSide(hex) === side
}

export const colorsOf = (colors: ReadonlyArray<string>, side: Side, bounds: TemperatureBounds): ReadonlyArray<string> =>
  colors.filter((color) => temperatureOf(color, bounds) === side)

export const WarmCoolLevels = ["basics", "tricky", "warm-picture", "cool-picture"] as const
export type WarmCoolLevel = (typeof WarmCoolLevels)[number]

export interface SortItem {
  readonly id: string
  readonly color: string
  readonly kind: SortItemKind
}

export interface LandedItem {
  readonly id: string
  readonly side: Side
}

export interface WarmCoolRound {
  readonly level: WarmCoolLevel | null
  readonly seed: number
  readonly landed: ReadonlyArray<LandedItem>
  readonly selected: string | null
  readonly misses: number
  readonly hint: boolean
  readonly last: string | null
  readonly missed: string | null
  readonly oops: number
  readonly crayon: string
  readonly fills: ReadonlyArray<string>
  readonly fresh: number | null
}

export interface WarmCoolRules {
  readonly roundSize: number
  readonly pictureCrayons: number
  readonly hintAfter: number
  readonly bounds: TemperatureBounds
  readonly parts: Readonly<Record<Side, number>>
}

export type WarmCoolCue = "blip" | "pop" | "fanfare"

export interface WarmCoolOutcome {
  readonly fields: Partial<WarmCoolRound>
  readonly cue: WarmCoolCue | null
  readonly finished: boolean
}

export const nextWarmCoolLevel = (level: WarmCoolLevel | null): WarmCoolLevel | undefined =>
  level === null ? undefined : WarmCoolLevels[WarmCoolLevels.indexOf(level) + 1]

export const dealItems = (level: WarmCoolLevel, seed: number, size: number): ReadonlyArray<SortItem> => {
  const random = seededRandom(seed)
  const half = size / 2
  const colors =
    level === "tricky"
      ? [
          ...shuffle(TrickyColors, random).slice(0, size - 2),
          ...shuffle(BasicWarmColors, random).slice(0, 1),
          ...shuffle(BasicCoolColors, random).slice(0, 1)
        ]
      : [...shuffle(BasicWarmColors, random).slice(0, half), ...shuffle(BasicCoolColors, random).slice(0, half)]
  return shuffle(colors, random).map((color, index) => ({
    id: `item-${index}`,
    color,
    kind: SortItemKinds[Math.floor(random() * SortItemKinds.length)] ?? "balloon"
  }))
}

export const isSortLevel = (level: WarmCoolLevel | null): boolean => level === "basics" || level === "tricky"

export const pictureSide = (level: WarmCoolLevel | null): Side => (level === "cool-picture" ? "cool" : "warm")

export const crayonsFor = (side: Side, bounds: TemperatureBounds): ReadonlyArray<string> =>
  colorsOf(
    Crayons.filter((crayon) => crayon.neon !== true).map((crayon) => crayon.ink),
    side,
    bounds
  )

const spread = <A>(items: ReadonlyArray<A>, count: number): ReadonlyArray<A> =>
  items.length <= count
    ? items
    : Array.from({ length: count }, (_, index) => items[Math.floor((index * items.length) / count)]).filter(
        (item): item is A => item !== undefined
      )

export const paletteFor = (side: Side, bounds: TemperatureBounds, perSide: number): ReadonlyArray<string> => {
  const own = spread(crayonsFor(side, bounds), perSide)
  const other = spread(crayonsFor(side === "warm" ? "cool" : "warm", bounds), perSide)
  return own.flatMap((color, index) => {
    const partner = other[index]
    return partner === undefined ? [color] : index % 2 === 0 ? [color, partner] : [partner, color]
  })
}

export const waitingItems = (round: WarmCoolRound, size: number): ReadonlyArray<SortItem> =>
  round.level === null
    ? []
    : dealItems(round.level, round.seed, size).filter((item) => !round.landed.some((landed) => landed.id === item.id))

export const isRoundFinished = (round: WarmCoolRound, rules: WarmCoolRules): boolean =>
  isSortLevel(round.level)
    ? waitingItems(round, rules.roundSize).length === 0
    : round.fills.length === rules.parts[pictureSide(round.level)] && round.fills.every((color) => color !== "")

export const startRound = (level: WarmCoolLevel, seed: number, rules: WarmCoolRules): WarmCoolRound => ({
  level,
  seed,
  landed: [],
  selected: null,
  misses: 0,
  hint: false,
  last: null,
  missed: null,
  oops: 0,
  crayon: crayonsFor(pictureSide(level), rules.bounds)[0] ?? "",
  fills: Array.from({ length: rules.parts[pictureSide(level)] }, () => ""),
  fresh: null
})

export const quiet = (fields: Partial<WarmCoolRound>, cue: WarmCoolCue | null = null): WarmCoolOutcome => ({
  fields,
  cue,
  finished: false
})

export const sortInto = (round: WarmCoolRound, id: string, side: Side, rules: WarmCoolRules): WarmCoolOutcome => {
  const item = waitingItems(round, rules.roundSize).find((candidate) => candidate.id === id)
  if (item === undefined || round.level === null) {
    return quiet({ selected: null })
  }
  if (!fitsSide(item.color, side, round.level === "tricky", rules.bounds)) {
    const misses = round.misses + 1
    return quiet({
      selected: null,
      misses,
      hint: round.hint || misses >= rules.hintAfter,
      missed: id,
      oops: round.oops + 1,
      last: null
    })
  }
  const landed = [...round.landed, { id, side }]
  const finished = isRoundFinished({ ...round, landed }, rules)
  return {
    fields: { landed, selected: null, misses: 0, hint: false, last: id, missed: null },
    cue: finished ? "fanfare" : "pop",
    finished
  }
}

export const pickCrayon = (round: WarmCoolRound, color: string, rules: WarmCoolRules): WarmCoolOutcome =>
  isSortLevel(round.level)
    ? quiet({})
    : temperatureOf(color, rules.bounds) === pictureSide(round.level)
      ? quiet({ crayon: color, missed: null }, "blip")
      : quiet({ missed: color, oops: round.oops + 1 }, "blip")

export const paintPart = (round: WarmCoolRound, index: number, rules: WarmCoolRules): WarmCoolOutcome => {
  if (isSortLevel(round.level) || round.crayon === "" || isRoundFinished(round, rules)) {
    return quiet({})
  }
  const fills = round.fills.map((color, part) => (part === index ? round.crayon : color))
  const finished = isRoundFinished({ ...round, fills }, rules)
  return { fields: { fills, fresh: index, missed: null }, cue: finished ? "fanfare" : "pop", finished }
}

export const hintSide = (
  round: WarmCoolRound,
  rules: WarmCoolRules
): { readonly item: string; readonly side: Side } | null => {
  const first = waitingItems(round, rules.roundSize)[0]
  if (first === undefined || !round.hint) {
    return null
  }
  return { item: first.id, side: fitsSide(first.color, "warm", false, rules.bounds) ? "warm" : "cool" }
}
