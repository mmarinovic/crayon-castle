import { clamp } from "./geometry.ts"
import type { Move, Outcome } from "./staircase.ts"

export interface BeatClock {
  readonly start: number
  readonly interval: number
  readonly first: number
}

export interface BeatLevel {
  readonly bpm: number
  readonly window: number
}

export type TapKind = "bloom" | "dot"

export type PhraseOutcome = "steady" | "wobbly" | "quiet"

export interface PhraseTally {
  readonly blooms: number
  readonly dots: number
}

export interface PhraseRules {
  readonly bloomShare: number
  readonly hitShare: number
}

export interface Petal {
  readonly angle: number
  readonly length: number
  readonly width: number
}

export const intervalOf = (bpm: number): number => 60_000 / Math.max(1, bpm)

export const startClock = (now: number, bpm: number, lead: number): BeatClock => ({
  start: now + lead,
  interval: intervalOf(bpm),
  first: 0
})

export const beatTime = (clock: BeatClock, index: number): number =>
  clock.start + (index - clock.first) * clock.interval

export const beatIndexAt = (clock: BeatClock, time: number): number =>
  clock.first + Math.floor((time - clock.start) / clock.interval)

export const beatPhase = (clock: BeatClock, time: number): number => {
  const raw = (time - clock.start) / clock.interval
  return raw - Math.floor(raw)
}

export interface NearBeat {
  readonly index: number
  readonly offset: number
}

export const nearestBeat = (clock: BeatClock, time: number): NearBeat => {
  const raw = (time - clock.start) / clock.interval
  const step = Math.round(raw)
  return { index: clock.first + step, offset: (raw - step) * clock.interval }
}

export const retime = (clock: BeatClock, now: number, bpm: number): BeatClock => {
  const next = Math.max(clock.first, beatIndexAt(clock, now) + 1)
  return { start: beatTime(clock, next), interval: intervalOf(bpm), first: next }
}

export const tapWindow = (level: BeatLevel, maxShare: number): number =>
  Math.min(level.window, intervalOf(level.bpm) * maxShare)

export const judgeTap = (offset: number, window: number, lag: number): TapKind =>
  Math.abs(offset - lag) <= window ? "bloom" : "dot"

export const judgePhrase = (tally: PhraseTally, beats: number, rules: PhraseRules): PhraseOutcome => {
  const taps = tally.blooms + tally.dots
  if (taps === 0) {
    return "quiet"
  }
  return tally.blooms >= Math.ceil(beats * rules.bloomShare) && tally.blooms / taps >= rules.hitShare
    ? "steady"
    : "wobbly"
}

export type BeatMoment = "countIn" | "first" | "phraseEnd" | "inPhrase"

export const beatMoment = (beat: number, countIn: number, beatsPerPhrase: number): BeatMoment => {
  if (beat < countIn) {
    return "countIn"
  }
  const step = beat - countIn
  return step === 0 ? "first" : step % beatsPerPhrase === 0 ? "phraseEnd" : "inPhrase"
}

export const phraseResult = (outcome: PhraseOutcome): Outcome =>
  outcome === "steady" ? "clean" : outcome === "wobbly" ? "struggled" : "okay"

export type PhraseFeedback = PhraseOutcome | "faster" | "slower"

export const phraseFeedback = (
  outcome: PhraseOutcome,
  move: Move,
  bpmBefore: number,
  bpmAfter: number
): PhraseFeedback => (move === "stay" ? outcome : bpmAfter > bpmBefore ? "faster" : "slower")

export const phraseOf = (beat: number, countIn: number, beatsPerPhrase: number): number =>
  beat < countIn ? -1 : Math.floor((beat - countIn) / beatsPerPhrase)

export const beatInBar = (beat: number, beatsPerBar: number): number =>
  ((beat % beatsPerBar) + beatsPerBar) % beatsPerBar

export const petalsFor = (beat: number, size: number, accent: boolean): ReadonlyArray<Petal> => {
  const count = 5 + (beat % 4)
  const turn = (beat * 0.61) % (Math.PI * 2)
  return Array.from({ length: count }, (_, index) => ({
    angle: turn + (index / count) * Math.PI * 2,
    length: size * (accent ? 1.15 : 1) * (index % 2 === 0 ? 1 : 0.86),
    width: size * (accent ? 0.62 : 0.55)
  }))
}

export const growth = (age: number, duration: number): number => {
  const t = clamp(age / Math.max(1, duration), 0, 1)
  const c = 1.70158
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

export const pulse = (phase: number): number => Math.max(0, 1 - phase * 3)
