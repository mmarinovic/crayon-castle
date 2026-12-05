import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { KidShapeIds } from "../constants/kid-shapes.ts"
import type { KidShape } from "../constants/kid-shapes.ts"
import { OddColors } from "../constants/odd-one-out.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.oddOneOut

export type OddTrait = "color" | "shape" | "size"
export type OddSize = "big" | "small"

export interface OddLevel {
  readonly count: number
  readonly traits: ReadonlyArray<OddTrait>
  readonly noise: boolean
}

export interface OddItem {
  readonly shape: KidShape
  readonly color: BasicColor
  readonly size: OddSize
}

export interface OddRound {
  readonly items: ReadonlyArray<OddItem>
  readonly odd: number
  readonly trait: OddTrait
}

export const oddLevel = (level: number): OddLevel => levelAt(Config.levels, level)

const noiseFor = (trait: OddTrait): OddTrait => (trait === "color" ? "shape" : "color")

const balanced = <A>(a: A, b: A, count: number, random: () => number): ReadonlyArray<A> => {
  const half = Math.max(2, randomInt(random, 2, count - 2))
  return shuffle(
    Array.from({ length: count }, (_, index) => (index < half ? a : b)),
    random
  )
}

const oddVersion = (
  base: OddItem,
  trait: OddTrait,
  otherShape: KidShape,
  otherColor: BasicColor,
  usedShapes: ReadonlyArray<KidShape>,
  shape: KidShape
): OddItem => {
  switch (trait) {
    case "color":
      return { ...base, color: otherColor }
    case "shape": {
      const used = new Set(usedShapes)
      const fresh = KidShapeIds.find((candidate) => candidate !== shape && !used.has(candidate))
      return { ...base, shape: fresh ?? otherShape }
    }
    case "size":
      return { ...base, size: "small" }
  }
}

export const makeOddRound = (level: number, seed: number): OddRound => {
  const spec = oddLevel(level)
  const random = seededRandom(seed)
  const trait = spec.traits[randomInt(random, 0, spec.traits.length - 1)] ?? "color"
  const [shape = "circle", otherShape = "square"] = shuffle(KidShapeIds, random)
  const [color = "red", otherColor = "blue", thirdColor = "green"] = shuffle(OddColors, random)
  const odd = randomInt(random, 0, spec.count - 1)
  const noisy = spec.noise && spec.count >= 4
  const noise = noiseFor(trait)
  const noiseShapes = balanced(shape, otherShape, spec.count, random)
  const noiseColors = balanced(color, thirdColor, spec.count, random)
  const items = Array.from({ length: spec.count }, (_, index): OddItem => {
    const base: OddItem = {
      shape: noisy && noise === "shape" ? (noiseShapes[index] ?? shape) : shape,
      color: noisy && noise === "color" ? (noiseColors[index] ?? color) : color,
      size: "big"
    }
    if (index !== odd) {
      return base
    }
    return oddVersion(base, trait, otherShape, otherColor, noisy ? noiseShapes : [], shape)
  })
  return { items, odd, trait }
}

export const isOdd = (round: OddRound, index: number): boolean => round.odd === index
