import { Context, Effect, Layer, Result } from "effect"
import { AppConfig } from "../config.ts"
import { FreezeBass, FreezeMelody, FreezeSparkleNotes } from "../constants/freeze-paint.ts"
import { AudioUnavailable } from "../domain/errors.ts"
import { AudioEngine, disconnect, isAudible, silently } from "./audio-engine.ts"

const config = AppConfig.freezePaint.music

export type FreezeMusicMode = "lively" | "slow"

const frequencyOf = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)

const pick = <A>(list: ReadonlyArray<A>, index: number, fallback: A): A =>
  list[((index % list.length) + list.length) % list.length] ?? fallback

const note = (
  ctx: AudioContext,
  out: AudioNode,
  options: {
    readonly midi: number
    readonly at: number
    readonly peak: number
    readonly length: number
    readonly type: OscillatorType
    readonly attack?: number
    readonly ratio?: number
  }
) => {
  const gain = ctx.createGain()
  const attack = options.attack ?? 0.005
  gain.gain.setValueAtTime(0.0001, options.at)
  gain.gain.exponentialRampToValueAtTime(options.peak, options.at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, options.at + options.length)
  gain.connect(out)
  const oscillator = ctx.createOscillator()
  oscillator.type = options.type
  oscillator.frequency.setValueAtTime(frequencyOf(options.midi) * (options.ratio ?? 1), options.at)
  oscillator.connect(gain)
  oscillator.start(options.at)
  oscillator.stop(options.at + options.length + 0.05)
}

interface FreezeGraph {
  readonly ctx: AudioContext
  readonly compressor: DynamicsCompressorNode
  readonly master: GainNode
  readonly sparkles: GainNode
}

export class FreezePaintMusic extends Context.Service<
  FreezePaintMusic,
  {
    play(mode: FreezeMusicMode): Effect.Effect<void>
    readonly hush: Effect.Effect<void>
    readonly sparkle: Effect.Effect<void>
  }
>()("paint/FreezePaintMusic") {
  static readonly layer = Layer.effect(
    FreezePaintMusic,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      let graph: FreezeGraph | null = null
      let mode: FreezeMusicMode | null = null
      let timer: ReturnType<typeof setInterval> | null = null
      let nextTime = 0
      let step = 0

      const graphOf = (ctx: AudioContext): FreezeGraph => {
        if (graph !== null && graph.ctx === ctx) {
          return graph
        }
        const compressor = ctx.createDynamicsCompressor()
        const master = ctx.createGain()
        master.gain.value = 0.0001
        master.connect(compressor).connect(ctx.destination)
        const sparkles = ctx.createGain()
        sparkles.connect(ctx.destination)
        graph = { ctx, compressor, master, sparkles }
        return graph
      }

      const wake: Effect.Effect<void> = silently(
        engine.wake.pipe(
          Effect.flatMap((ctx) =>
            Effect.try({ try: () => graphOf(ctx), catch: () => new AudioUnavailable({ reason: "failed" }) })
          )
        )
      )

      const ready = (): FreezeGraph | null => (graph !== null && isAudible(graph.ctx) ? graph : null)

      const lively = (ctx: AudioContext, out: AudioNode, at: number, eighth: number) => {
        const beat = Math.floor(step / 2)
        if (step % 2 === 0) {
          note(ctx, out, {
            midi: pick(FreezeBass, Math.floor(beat / 2), 48),
            at,
            peak: 0.22,
            length: 0.3,
            type: "triangle"
          })
          note(ctx, out, { midi: pick(FreezeMelody, beat, 72), at, peak: 0.16, length: 0.45, type: "sine" })
          note(ctx, out, { midi: pick(FreezeMelody, beat, 72), at, peak: 0.04, length: 0.12, type: "sine", ratio: 4 })
        } else {
          note(ctx, out, { midi: 96, at, peak: 0.025, length: 0.05, type: "triangle" })
          if (beat % 4 === 3) {
            note(ctx, out, { midi: pick(FreezeMelody, beat + 1, 74), at, peak: 0.09, length: 0.3, type: "sine" })
          }
        }
        return eighth
      }

      const slow = (ctx: AudioContext, out: AudioNode, at: number, eighth: number) => {
        const beat = Math.floor(step / 2)
        if (step % 2 === 0) {
          note(ctx, out, { midi: pick(FreezeMelody, beat, 72) + 12, at, peak: 0.12, length: 1.4, type: "sine" })
          if (beat % 4 === 0) {
            for (const offset of [0, 7, 16]) {
              note(ctx, out, {
                midi: pick(FreezeBass, beat / 4, 48) + offset,
                at,
                peak: 0.05,
                length: eighth * 8,
                type: "triangle",
                attack: 0.4
              })
            }
          }
        }
        return eighth
      }

      const schedule = (): void => {
        const target = ready()
        if (target === null || mode === null) {
          return
        }
        const { ctx, master } = target
        const current = mode
        const eighth = 60 / (current === "lively" ? config.livelyBpm : config.slowBpm) / 2
        if (nextTime < ctx.currentTime) {
          nextTime = ctx.currentTime + 0.05
        }
        Result.try({
          try: () => {
            while (nextTime < ctx.currentTime + config.lookahead) {
              nextTime +=
                current === "lively" ? lively(ctx, master, nextTime, eighth) : slow(ctx, master, nextTime, eighth)
              step += 1
            }
          },
          catch: () => new AudioUnavailable({ reason: "failed" })
        })
      }

      const play = (next: FreezeMusicMode): void => {
        mode = next
        if (graph !== null) {
          graph.master.gain.cancelScheduledValues(graph.ctx.currentTime)
          graph.master.gain.setTargetAtTime(config.masterVolume, graph.ctx.currentTime, 0.12)
          nextTime = graph.ctx.currentTime + 0.06
        }
        timer ??= setInterval(schedule, config.tickMs)
      }

      const hush = (): void => {
        mode = null
        if (timer !== null) {
          clearInterval(timer)
          timer = null
        }
        if (graph !== null) {
          graph.master.gain.cancelScheduledValues(graph.ctx.currentTime)
          graph.master.gain.setTargetAtTime(0.0001, graph.ctx.currentTime, 0.05)
        }
      }

      const sparkle: Effect.Effect<void> = silently(
        engine.play((ctx) => {
          if (graph === null || graph.ctx !== ctx) {
            return
          }
          const out = ctx.createGain()
          out.gain.value = config.sparkleVolume
          out.connect(graph.sparkles)
          FreezeSparkleNotes.forEach((midi, index) => {
            const at = ctx.currentTime + 0.02 + index * 0.09
            note(ctx, out, { midi, at, peak: 0.6, length: 0.9, type: "sine" })
            note(ctx, out, { midi, at, peak: 0.18, length: 0.4, type: "sine", ratio: 2.76 })
          })
        })
      )

      yield* Effect.addFinalizer(() =>
        Effect.suspend(() => {
          hush()
          const closing = graph
          graph = null
          return closing === null ? Effect.void : disconnect(closing.master, closing.compressor, closing.sparkles)
        })
      )

      return FreezePaintMusic.of({
        play: (next) => wake.pipe(Effect.andThen(Effect.sync(() => play(next)))),
        hush: Effect.sync(hush),
        sparkle: wake.pipe(Effect.andThen(sparkle))
      })
    })
  )
}
