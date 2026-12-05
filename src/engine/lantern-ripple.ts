import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"

export type LanternMode = "forward" | "binding" | "backward" | "shift"

export interface LanternLevel {
  readonly mode: LanternMode
  readonly rows: number
  readonly cols: number
  readonly span: number
  readonly tray: number
}

export interface LitLantern {
  readonly spot: number
  readonly color: number
}

export interface LanternTrial {
  readonly lanterns: ReadonlyArray<LitLantern>
  readonly tray: ReadonlyArray<number>
  readonly quarter: number
}

export type LanternAnswer =
  | { readonly _tag: "Lit"; readonly spot: number; readonly color: number; readonly finished: boolean }
  | { readonly _tag: "Missed"; readonly spot: number }
  | { readonly _tag: "Ignored" }

const range = (count: number): ReadonlyArray<number> => Array.from({ length: count }, (_, index) => index)

export const isSequence = (mode: LanternMode): boolean => mode === "forward" || mode === "backward"

export const dealTrial = (level: LanternLevel, random: Random, colorCount: number): LanternTrial => {
  const spots = shuffle(range(level.rows * level.cols), random).slice(0, level.span)
  const colors = shuffle(range(colorCount), random)
  const lanterns = spots.map((spot, index) => ({ spot, color: colors[index % colors.length] ?? 0 }))
  const used = lanterns.map((lantern) => lantern.color)
  const extra = colors.filter((color) => !used.includes(color)).slice(0, Math.max(0, level.tray - used.length))
  const tray = shuffle([...new Set(used), ...extra], random)
  const quarter = level.mode === "shift" ? (random() < 0.5 ? 1 : -1) : 0
  return { lanterns, tray, quarter }
}

export const answerOrder = (trial: LanternTrial, mode: LanternMode): ReadonlyArray<LitLantern> =>
  mode === "backward" ? [...trial.lanterns].reverse() : trial.lanterns

export const expectedNext = (trial: LanternTrial, mode: LanternMode, lit: ReadonlyArray<number>): LitLantern | null =>
  isSequence(mode)
    ? (answerOrder(trial, mode)[lit.length] ?? null)
    : (trial.lanterns.find((lantern) => !lit.includes(lantern.spot)) ?? null)

export const answer = (
  trial: LanternTrial,
  mode: LanternMode,
  lit: ReadonlyArray<number>,
  spot: number,
  color: number | null
): LanternAnswer => {
  if (lit.includes(spot)) {
    return { _tag: "Ignored" }
  }
  const finished = lit.length + 1 >= trial.lanterns.length
  if (isSequence(mode)) {
    const expected = answerOrder(trial, mode)[lit.length]
    return expected !== undefined && expected.spot === spot
      ? { _tag: "Lit", spot, color: expected.color, finished }
      : { _tag: "Missed", spot }
  }
  if (color === null) {
    return { _tag: "Ignored" }
  }
  const lantern = trial.lanterns.find((item) => item.spot === spot)
  return lantern !== undefined && lantern.color === color
    ? { _tag: "Lit", spot, color, finished }
    : { _tag: "Missed", spot }
}

export const colorOf = (trial: LanternTrial, spot: number): number | null =>
  trial.lanterns.find((lantern) => lantern.spot === spot)?.color ?? null

export const turnedSpot = (spot: number, size: number, quarter: number): number => {
  const row = Math.floor(spot / size)
  const col = spot % size
  const turns = ((quarter % 4) + 4) % 4
  let r = row
  let c = col
  for (let index = 0; index < turns; index++) {
    const next = c
    c = size - 1 - r
    r = next
  }
  return r * size + c
}

export const LanternPhases = ["ready", "watch", "move", "answer", "lit", "done"] as const
export type LanternPhase = (typeof LanternPhases)[number]

export const trialSeed = (seed: number, trial: number, step: number): number => seed + trial * step

export interface HoldRules {
  readonly holdBaseMs: number
  readonly holdPerLanternMs: number
}

export const holdMs = (level: LanternLevel, rules: HoldRules): number =>
  rules.holdBaseMs + rules.holdPerLanternMs * level.span

export interface LanternState {
  readonly phase: LanternPhase
  readonly glowing: boolean
  readonly step: number
  readonly lit: ReadonlyArray<number>
  readonly stepMisses: number
  readonly miss: number | null
  readonly misses: number
}

export interface LanternLight {
  readonly spot: number
  readonly color: number | null
  readonly bright: boolean
  readonly hint: number | null
  readonly wobble: string | null
}

export const lanternLights = (
  trial: LanternTrial,
  level: LanternLevel,
  state: LanternState,
  hintAfter: number
): ReadonlyArray<LanternLight> => {
  const expected =
    state.phase === "answer" && state.stepMisses >= hintAfter ? expectedNext(trial, level.mode, state.lit) : null
  return range(level.rows * level.cols).map((spot) => {
    const lantern = trial.lanterns.find((item) => item.spot === spot)
    const index = trial.lanterns.findIndex((item) => item.spot === spot)
    const showing =
      state.phase === "watch" &&
      state.glowing &&
      lantern !== undefined &&
      (isSequence(level.mode) ? index === state.step : true)
    const answered = state.lit.includes(spot) || state.phase === "done"
    const color = lantern !== undefined && (showing || answered || state.phase === "lit") ? lantern.color : null
    return {
      spot,
      color,
      bright: showing || state.phase === "lit" || state.phase === "done",
      hint: expected !== null && expected.spot === spot ? expected.color : null,
      wobble: state.miss === spot ? `miss-${state.misses}` : null
    }
  })
}

export const trialsDone = (phase: LanternPhase, trial: number, trials: number): number =>
  phase === "done" ? trials : trial + (phase === "lit" ? 1 : 0)

export const roundStars = (mistakes: number, limits: readonly [number, number]): number =>
  mistakes <= limits[0] ? 3 : mistakes <= limits[1] ? 2 : 1
