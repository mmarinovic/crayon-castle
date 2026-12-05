import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { AudioEngine, disconnect, silently } from "./audio-engine.ts"
import { clamp } from "../engine/geometry.ts"

export interface ChimeNote {
  readonly frequency: number
  readonly delay: number
}

const tone = (
  ctx: AudioContext,
  out: AudioNode,
  frequency: number,
  start: number,
  length: number,
  type: OscillatorType,
  level: number
): void => {
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(level, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  oscillator.connect(gain).connect(out)
  oscillator.start(start)
  oscillator.stop(start + length + 0.05)
}

export class LoomChimes extends Context.Service<
  LoomChimes,
  {
    readonly marimba: (notes: ReadonlyArray<ChimeNote>) => Effect.Effect<void>
    readonly buzz: Effect.Effect<void>
    readonly zip: (count: number) => Effect.Effect<void>
  }
>()("feedback/LoomChimes") {
  static readonly layerWebAudio = Layer.effect(
    LoomChimes,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      let output: GainNode | null = null

      const outputOf = (ctx: AudioContext): GainNode => {
        if (output === null || output.context !== ctx) {
          output = ctx.createGain()
          output.gain.value = AppConfig.loomWeaver.volume
          output.connect(ctx.destination)
        }
        return output
      }

      yield* Effect.addFinalizer(() => Effect.suspend(() => disconnect(output)))

      const safely = (play: (ctx: AudioContext, out: GainNode) => void): Effect.Effect<void> =>
        silently(engine.play((ctx) => play(ctx, outputOf(ctx))))

      const length = AppConfig.loomWeaver.noteLength

      return LoomChimes.of({
        marimba: (notes) =>
          safely((ctx, out) => {
            for (const note of notes) {
              const start = ctx.currentTime + 0.01 + note.delay
              tone(ctx, out, note.frequency, start, length, "sine", 0.9)
              tone(ctx, out, note.frequency * 4, start, length * 0.18, "sine", 0.22)
              tone(ctx, out, note.frequency * 10, start, 0.03, "triangle", 0.08)
            }
          }),
        buzz: safely((ctx, out) => {
          const start = ctx.currentTime + 0.01
          for (let index = 0; index < 3; index++) {
            tone(ctx, out, 110 - index * 8, start + index * 0.09, 0.08, "square", 0.25)
          }
        }),
        zip: (count) =>
          safely((ctx, out) => {
            const steps = clamp(count, 3, 14)
            for (let index = 0; index < steps; index++) {
              tone(ctx, out, 900 + index * 90, ctx.currentTime + 0.01 + index * 0.035, 0.05, "triangle", 0.35)
            }
          })
      })
    })
  )
}
