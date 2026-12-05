import { seededRandom } from "./random.ts"
import type { Random } from "./random.ts"
import type { Outcome } from "./staircase.ts"

export const FreezeCues = ["paint", "slow", "blue", "freeze"] as const
export type FreezeCue = (typeof FreezeCues)[number]
type ActiveCue = Exclude<FreezeCue, "freeze">

export interface FreezeLevel {
  readonly cues: ReadonlyArray<ActiveCue>
  readonly paintMs: readonly [number, number]
  readonly freezeMs: readonly [number, number]
  readonly graceMs: number
}

export interface CueStep {
  readonly cue: FreezeCue
  readonly ms: number
}

export interface CueTally {
  readonly painted: number
  readonly slips: number
}

export type CueOutcome = "win" | "miss" | "skip"

export const CueOutcomes: Readonly<Record<CueOutcome, Outcome>> = { win: "clean", miss: "struggled", skip: "okay" }

export interface Circle {
  readonly x: number
  readonly y: number
  readonly r: number
}

export type PatchTone = "blue" | "sun" | "pink"

export interface Patch {
  readonly tone: PatchTone
  readonly circles: ReadonlyArray<Circle>
}

export const seeded = (seed: number): Random => seededRandom(seed >>> 0 || 1)

const between = (random: () => number, range: readonly [number, number]): number =>
  Math.round(range[0] + random() * (range[1] - range[0]))

export const isFreezeStep = (step: number): boolean => step % 2 === 1

export const trialOf = (step: number): number => Math.floor(step / 2)

export const planCue = (level: FreezeLevel, step: number, seed: number): CueStep => {
  const random = seeded(seed * 977 + step * 131 + 7)
  if (isFreezeStep(step)) {
    return { cue: "freeze", ms: between(random, level.freezeMs) }
  }
  const pool = step === 0 ? ["paint" as const] : level.cues
  const cue = pool[Math.floor(random() * pool.length)] ?? "paint"
  return { cue, ms: between(random, level.paintMs) }
}

export const judgeCue = (cue: FreezeCue, tally: CueTally, allowed: number): CueOutcome => {
  if (cue === "paint") {
    return "skip"
  }
  if (cue === "freeze") {
    return tally.slips <= allowed ? "win" : "miss"
  }
  if (tally.painted === 0) {
    return "skip"
  }
  return tally.slips <= allowed ? "win" : "miss"
}

export interface FreezeTally {
  readonly freezes: number
  readonly frozen: number
  readonly clean: boolean
  readonly finished: boolean
}

export const tallyCue = (
  totals: { readonly freezes: number; readonly frozen: number },
  step: number,
  outcome: CueOutcome,
  target: number
): FreezeTally => {
  const wasFreeze = isFreezeStep(step)
  const clean = wasFreeze && outcome === "win"
  const freezes = totals.freezes + (wasFreeze ? 1 : 0)
  return { freezes, frozen: totals.frozen + (clean ? 1 : 0), clean, finished: freezes >= target }
}

export const isRushing = (distance: number, ms: number, maxSpeed: number): boolean => ms > 0 && distance / ms > maxSpeed

export const inCircle = (circle: Circle, x: number, y: number): boolean =>
  (x - circle.x) * (x - circle.x) + (y - circle.y) * (y - circle.y) <= circle.r * circle.r

export const patchAt = (patches: ReadonlyArray<Patch>, x: number, y: number): PatchTone | null =>
  patches.find((patch) => patch.circles.some((circle) => inCircle(circle, x, y)))?.tone ?? null

export const makePatches = (seed: number, aspect: number): ReadonlyArray<Patch> => {
  const random = seeded(seed)
  const cols = aspect >= 1 ? 3 : 2
  const tones: ReadonlyArray<PatchTone> =
    cols === 3 ? ["blue", "sun", "blue", "pink", "blue", "sun"] : ["blue", "sun", "pink", "blue", "blue", "sun"]
  const rows = Math.ceil(tones.length / cols)
  const cellW = 1 / cols
  const cellH = 1 / Math.max(aspect, 0.01) / rows
  const base = Math.min(cellW, cellH) * 0.29
  return tones.map((tone, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    const cx = (col + 0.5) * cellW + (random() - 0.5) * cellW * 0.25
    const cy = (row + 0.5) * cellH + (random() - 0.5) * cellH * 0.25
    const circles = Array.from({ length: 3 }, (_, part) => {
      const angle = random() * Math.PI * 2
      const spread = part === 0 ? 0 : base * 0.5
      return {
        x: cx + Math.cos(angle) * spread,
        y: cy + Math.sin(angle) * spread,
        r: base * (part === 0 ? 1 : 0.7 + random() * 0.2)
      }
    })
    return { tone, circles }
  })
}

export const levelHasBlue = (level: FreezeLevel): boolean => level.cues.includes("blue")
