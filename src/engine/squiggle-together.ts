import type { AgeBand } from "../domain/age-band.ts"
import { seededRandom } from "./random.ts"
import type { Random } from "./random.ts"
import type { Point } from "./geometry.ts"
import { distance, clamp } from "./geometry.ts"

export const SquigglePlayers = ["star", "heart"] as const
export type SquigglePlayer = (typeof SquigglePlayers)[number]

export const SquiggleModes = ["together", "solo"] as const
export type SquiggleMode = (typeof SquiggleModes)[number]

export const TalkPrompts = ["what", "doing", "story", "name", "where", "feel"] as const
export type TalkPrompt = (typeof TalkPrompts)[number]

export const ChallengeThings = ["eyes", "hat", "sun", "wheels", "wings", "flowers", "tail", "house", "friend"] as const
export type ChallengeThing = (typeof ChallengeThings)[number]

export const SquigglePhases = ["pick", "squiggle", "handover", "picture", "talk", "finished"] as const
export type SquigglePhase = (typeof SquigglePhases)[number]

export const otherPlayer = (player: SquigglePlayer): SquigglePlayer => (player === "star" ? "heart" : "star")

export const firstSquiggler = (band: AgeBand): SquigglePlayer => (band === "3-4" ? "heart" : "star")

export const turnPlayer = (phase: SquigglePhase, squiggler: SquigglePlayer): SquigglePlayer =>
  phase === "squiggle" ? squiggler : otherPlayer(squiggler)

export const promptsFor = (round: number, count: number): ReadonlyArray<TalkPrompt> =>
  Array.from(
    { length: Math.min(count, TalkPrompts.length) },
    (_, index) => TalkPrompts[(round * count + index) % TalkPrompts.length] ?? "what"
  )

export const currentPrompt = (asked: TalkPrompt | null, round: number, count: number): TalkPrompt =>
  asked ?? promptsFor(round, count)[0] ?? "what"

export const challengeFor = (random: Random, count: number): ReadonlyArray<ChallengeThing> => {
  const pool = [...ChallengeThings]
  const picked: Array<ChallengeThing> = []
  while (picked.length < count && pool.length > 0) {
    const index = Math.floor(random() * pool.length)
    const [thing] = pool.splice(index, 1)
    if (thing !== undefined) {
      picked.push(thing)
    }
  }
  return picked
}

export interface SquiggleShape {
  readonly turns: number
  readonly margin: number
  readonly samples: number
}

const catmullRom = (p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point => {
  const t2 = t * t
  const t3 = t2 * t
  const axis = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  return { x: axis(p0.x, p1.x, p2.x, p3.x), y: axis(p0.y, p1.y, p2.y, p3.y) }
}

export const smoothPath = (controls: ReadonlyArray<Point>, samples: number): ReadonlyArray<Point> => {
  if (controls.length < 2) {
    return controls
  }
  const at = (index: number): Point => controls[Math.max(0, Math.min(controls.length - 1, index))] ?? { x: 0.5, y: 0.5 }
  const points: Array<Point> = []
  for (let index = 0; index < controls.length - 1; index++) {
    for (let step = 0; step < samples; step++) {
      points.push(catmullRom(at(index - 1), at(index), at(index + 1), at(index + 2), step / samples))
    }
  }
  points.push(at(controls.length - 1))
  return points
}

export const castleSquiggle = (random: Random, shape: SquiggleShape): ReadonlyArray<Point> => {
  const span = 1 - shape.margin * 2
  const controls: Array<Point> = []
  let angle = random() * Math.PI * 2
  let current = { x: 0.5 + (random() - 0.5) * span * 0.5, y: 0.5 + (random() - 0.5) * span * 0.5 }
  controls.push(current)
  for (let index = 0; index < shape.turns; index++) {
    angle += (random() - 0.5) * Math.PI * 1.4 + Math.PI * 0.35
    const reach = span * (0.22 + random() * 0.2)
    const next = {
      x: clamp(current.x + Math.cos(angle) * reach, shape.margin, 1 - shape.margin),
      y: clamp(current.y + Math.sin(angle) * reach, shape.margin, 1 - shape.margin)
    }
    controls.push(next)
    current = next
  }
  return smoothPath(controls, shape.samples).map((point) => ({
    x: clamp(point.x, shape.margin / 2, 1 - shape.margin / 2),
    y: clamp(point.y, shape.margin / 2, 1 - shape.margin / 2)
  }))
}

export const pointsUpTo = (points: ReadonlyArray<Point>, length: number): ReadonlyArray<Point> => {
  const first = points[0]
  if (first === undefined) {
    return []
  }
  const kept: Array<Point> = [first]
  let travelled = 0
  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1] ?? first
    const point = points[index] ?? previous
    const step = distance(previous, point)
    if (travelled + step >= length) {
      const t = step === 0 ? 0 : (length - travelled) / step
      kept.push({ x: previous.x + (point.x - previous.x) * t, y: previous.y + (point.y - previous.y) * t })
      return kept
    }
    travelled += step
    kept.push(point)
  }
  return kept
}

export const roundChallenge = (seed: number, offset: number, count: number): ReadonlyArray<ChallengeThing> =>
  challengeFor(seededRandom(seed + offset), count)

export const cleanCaption = (caption: string, limit: number): string =>
  caption.replaceAll(/\s+/g, " ").trimStart().slice(0, limit)
