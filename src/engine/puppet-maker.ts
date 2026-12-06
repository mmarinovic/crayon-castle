import { EyeIds, HairIds, HatIds, MouthIds, PuppetColorIds, PuppetKindIds } from "../constants/puppet-maker.ts"
import type {
  PuppetColor,
  PuppetEyes,
  PuppetHair,
  PuppetHat,
  PuppetKind,
  PuppetMouth
} from "../constants/puppet-maker.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import type { Random } from "./random.ts"

export const PuppetStepIds = ["body", "eyes", "mouth", "hair", "hat"] as const
export type PuppetStep = (typeof PuppetStepIds)[number]

export interface Puppet {
  readonly kind: PuppetKind
  readonly color: PuppetColor
  readonly eyes: PuppetEyes | null
  readonly mouth: PuppetMouth | null
  readonly hair: PuppetHair | null
  readonly hat: PuppetHat | null
}

export const blankPuppet = (kind: PuppetKind, color: PuppetColor): Puppet => ({
  kind,
  color,
  eyes: null,
  mouth: null,
  hair: null,
  hat: null
})

const pick = <A>(items: ReadonlyArray<A>, random: Random, fallback: A): A =>
  items[randomInt(random, 0, items.length - 1)] ?? fallback

export const startPuppet = (seed: number): Puppet => {
  const random = seededRandom(seed)
  return blankPuppet(pick(PuppetKindIds, random, "sock"), pick(PuppetColorIds, random, "blue"))
}

export const surprisePuppet = (seed: number): Puppet => {
  const random = seededRandom(seed * 7 + 3)
  return {
    kind: pick(PuppetKindIds, random, "sock"),
    color: pick(PuppetColorIds, random, "blue"),
    eyes: pick(EyeIds, random, "round"),
    mouth: pick(MouthIds, random, "smile"),
    hair: pick(HairIds, random, "none"),
    hat: pick(HatIds, random, "none")
  }
}

export const nextStep = (step: PuppetStep): PuppetStep | null => PuppetStepIds[PuppetStepIds.indexOf(step) + 1] ?? null

export const isReady = (puppet: Puppet): boolean => puppet.eyes !== null && puppet.mouth !== null

export const stepDone = (puppet: Puppet, step: PuppetStep): boolean =>
  step === "body"
    ? true
    : step === "eyes"
      ? puppet.eyes !== null
      : step === "mouth"
        ? puppet.mouth !== null
        : step === "hair"
          ? puppet.hair !== null
          : puppet.hat !== null

export const greetingOrder = (seed: number, count: number): ReadonlyArray<number> =>
  shuffle(
    Array.from({ length: count }, (_, index) => index),
    seededRandom(seed + 11)
  )

export const greetingAt = (seed: number, talks: number, count: number): number => {
  const order = greetingOrder(seed + Math.floor(talks / Math.max(1, count)), count)
  return order[talks % Math.max(1, count)] ?? 0
}
