import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { clamp } from "./geometry.ts"

const TrackRules = ["color", "shape", "pattern"] as const
export type TrackRule = (typeof TrackRules)[number]

type TrackSchedule = "fixed" | "blocks" | "mixed"

export interface TrackLevel {
  readonly tunnels: number
  readonly rules: ReadonlyArray<TrackRule>
  readonly distract: ReadonlyArray<TrackRule>
  readonly schedule: TrackSchedule
  readonly blocks: ReadonlyArray<number>
  readonly cars: number
  readonly banShare: number
  readonly rollMs: number
}

export interface TrackLook {
  readonly color: number
  readonly shape: number
  readonly pattern: number
}

export interface TrackCar extends TrackLook {
  readonly rule: TrackRule
  readonly ban: number | null
}

export interface TrackTrain {
  readonly tunnels: ReadonlyArray<TrackLook>
  readonly cars: ReadonlyArray<TrackCar>
}

export interface TrackDeal {
  readonly conflictShare: number
  readonly switchShare: number
  readonly maxRun: number
  readonly featureCount: number
}

const NeutralShape = 1
const NeutralPattern = 0

const pick = <A>(items: ReadonlyArray<A>, random: Random, fallback: A): A =>
  items[Math.floor(random() * items.length)] ?? fallback

export const ruleSchedule = (level: TrackLevel, random: Random, deal: TrackDeal): ReadonlyArray<TrackRule> => {
  const first = level.rules[0] ?? "color"
  if (level.schedule === "fixed" || level.rules.length < 2) {
    return Array.from({ length: level.cars }, () => first)
  }
  if (level.schedule === "blocks") {
    return level.blocks.flatMap((size, block) =>
      Array.from({ length: size }, () => level.rules[block % level.rules.length] ?? first)
    )
  }
  const out: Array<TrackRule> = []
  let current = pick(level.rules, random, first)
  let run = 0
  for (let index = 0; index < level.cars; index++) {
    if (index > 0 && (run >= deal.maxRun || random() < deal.switchShare)) {
      current = pick(
        level.rules.filter((rule) => rule !== current),
        random,
        current
      )
      run = 0
    }
    out.push(current)
    run++
  }
  return out
}

export const varyingRules = (level: TrackLevel): ReadonlyArray<TrackRule> =>
  TrackRules.filter((rule) => level.rules.includes(rule) || level.distract.includes(rule))

export const dealTrain = (level: TrackLevel, random: Random, deal: TrackDeal): TrackTrain => {
  const varying = varyingRules(level)
  const values = (rule: TrackRule): ReadonlyArray<number> =>
    varying.includes(rule)
      ? shuffle(
          Array.from({ length: deal.featureCount }, (_, index) => index),
          random
        ).slice(0, level.tunnels)
      : Array.from({ length: level.tunnels }, () => (rule === "shape" ? NeutralShape : NeutralPattern))
  const colors = values("color")
  const shapes = values("shape")
  const patterns = values("pattern")
  const tunnels = Array.from({ length: level.tunnels }, (_, index) => ({
    color: colors[index] ?? 0,
    shape: shapes[index] ?? NeutralShape,
    pattern: patterns[index] ?? NeutralPattern
  }))
  const indexes = tunnels.map((_, index) => index)
  const rules = ruleSchedule(level, random, deal)
  const cars = rules.map((rule): TrackCar => {
    const banned = level.banShare > 0 && random() < level.banShare
    const target = pick(indexes, random, 0)
    const others = indexes.filter((index) => index !== target)
    const feature = (name: TrackRule): number => {
      const key = name === "color" ? "color" : name === "shape" ? "shape" : "pattern"
      if (banned ? name === "color" : name === rule) {
        return tunnels[target]?.[key] ?? 0
      }
      if (!varying.includes(name)) {
        return tunnels[0]?.[key] ?? 0
      }
      const from = random() < deal.conflictShare ? pick(others, random, target) : target
      return tunnels[from]?.[key] ?? 0
    }
    return {
      color: feature("color"),
      shape: feature("shape"),
      pattern: feature("pattern"),
      rule: banned ? "color" : rule,
      ban: banned ? target : null
    }
  })
  return { tunnels, cars }
}

export const acceptedTunnels = (tunnels: ReadonlyArray<TrackLook>, car: TrackCar): ReadonlyArray<number> => {
  const indexes = tunnels.map((_, index) => index)
  if (car.ban !== null) {
    return indexes.filter((index) => index !== car.ban)
  }
  return indexes.filter((index) => tunnels[index]?.[car.rule] === car[car.rule])
}

export const isAccepted = (tunnels: ReadonlyArray<TrackLook>, car: TrackCar, tunnel: number): boolean =>
  acceptedTunnels(tunnels, car).includes(tunnel)

export const signOf = (car: TrackCar): string => (car.ban === null ? car.rule : `ban-${car.ban}`)

export const signChanges = (cars: ReadonlyArray<TrackCar>, index: number): boolean => {
  const car = cars[index]
  const before = cars[index - 1]
  return car !== undefined && before !== undefined && signOf(car) !== signOf(before)
}

export interface PaceBounds {
  readonly min: number
  readonly max: number
  readonly faster: number
  readonly slower: number
  readonly quickShare: number
  readonly slowShare: number
}

export const nextPace = (pace: number, quick: number, cars: number, bounds: PaceBounds): number => {
  const share = cars === 0 ? 0 : quick / cars
  const factor = share >= bounds.quickShare ? bounds.faster : share <= bounds.slowShare ? bounds.slower : 1
  return clamp(pace * factor, bounds.min, bounds.max)
}

export const forgiven = (mistakes: number, slack: number): number => (mistakes <= slack ? 0 : mistakes)

export interface StarMistakes {
  readonly three: number
  readonly two: number
}

export const trainStars = (mistakes: number, limits: StarMistakes): number =>
  mistakes <= limits.three ? 3 : mistakes <= limits.two ? 2 : 1

export interface TrackHelpState {
  readonly active: boolean
  readonly toddler: boolean
  readonly car: number
  readonly carMistakes: number
  readonly hinted: boolean
  readonly slow: boolean
}

export interface TrackHelp {
  readonly glow: ReadonlyArray<number>
  readonly hand: number | null
}

export const trackHelp = (accepted: ReadonlyArray<number>, state: TrackHelpState): TrackHelp => {
  const helped = state.carMistakes > 0 || state.hinted || (state.toddler && (state.slow || state.car === 0))
  const demo = state.toddler && state.car === 0
  return {
    glow: state.active && helped ? accepted : [],
    hand: state.active && (state.hinted || demo || (state.toddler && state.slow)) ? (accepted[0] ?? null) : null
  }
}
