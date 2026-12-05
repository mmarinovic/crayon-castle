import { Context, Effect, Layer, Result } from "effect"
import { AppConfig } from "../config.ts"
import { BeatChords, BeatMelody, BeatScale } from "../constants/beat-painter.ts"
import { beatTime } from "../engine/beat-painter.ts"
import type { BeatClock, TapKind } from "../engine/beat-painter.ts"
import { AudioUnavailable } from "../domain/errors.ts"
import { AudioEngine, disconnect, isAudible, silently } from "./audio-engine.ts"

const config = AppConfig.beatPainter

const frequencyOf = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)

const pick = <A>(list: ReadonlyArray<A>, index: number, fallback: A): A =>
  list[((index % list.length) + list.length) % list.length] ?? fallback

const envelope = (ctx: AudioContext, out: AudioNode, at: number, peak: number, attack: number, length: number) => {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  gain.connect(out)
  return gain
}

const tone = (
  ctx: AudioContext,
  out: AudioNode,
  options: {
    readonly frequency: number
    readonly at: number
    readonly peak: number
    readonly length: number
    readonly type: OscillatorType
    readonly attack?: number
    readonly drop?: number
  }
) => {
  const gain = envelope(ctx, out, options.at, options.peak, options.attack ?? 0.005, options.length)
  const oscillator = ctx.createOscillator()
  oscillator.type = options.type
  oscillator.frequency.setValueAtTime(options.frequency * (options.drop ?? 1), options.at)
  if (options.drop !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(options.frequency, options.at + options.length * 0.6)
  }
  oscillator.connect(gain)
  oscillator.start(options.at)
  oscillator.stop(options.at + options.length + 0.05)
}

const marimba = (ctx: AudioContext, out: AudioNode, midi: number, at: number, peak: number) => {
  const frequency = frequencyOf(midi)
  tone(ctx, out, { frequency, at, peak, length: 0.7, type: "sine" })
  tone(ctx, out, { frequency: frequency * 4, at, peak: peak * 0.22, length: 0.18, type: "sine" })
}

const pad = (ctx: AudioContext, out: AudioNode, notes: ReadonlyArray<number>, at: number, length: number) => {
  const filter = ctx.createBiquadFilter()
  filter.type = "lowpass"
  filter.frequency.value = 1100
  filter.connect(out)
  for (const midi of notes) {
    tone(ctx, filter, { frequency: frequencyOf(midi), at, peak: 0.05, length, type: "triangle", attack: 0.25 })
  }
}

const shaker = (ctx: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, peak: number) => {
  const source = ctx.createBufferSource()
  source.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = "highpass"
  filter.frequency.value = 5200
  source.connect(filter).connect(envelope(ctx, out, at, peak, 0.004, 0.07))
  source.start(at)
  source.stop(at + 0.1)
}

interface BeatGraph {
  readonly ctx: AudioContext
  readonly compressor: DynamicsCompressorNode
  readonly master: GainNode
  readonly noise: AudioBuffer
}

export class BeatPainterMusic extends Context.Service<
  BeatPainterMusic,
  {
    follow(clock: BeatClock, audible: boolean): Effect.Effect<void>
    readonly stop: Effect.Effect<void>
    audible(on: boolean): Effect.Effect<void>
    chime(kind: TapKind, beat: number): Effect.Effect<void>
  }
>()("paint/BeatPainterMusic") {
  static readonly layer = Layer.effect(
    BeatPainterMusic,
    Effect.gen(function* () {
      const music = config.music
      const engine = yield* AudioEngine
      let graph: BeatGraph | null = null
      let clock: BeatClock | null = null
      let sound = false
      let next = 0
      let lastAt = Number.NEGATIVE_INFINITY
      let timer: ReturnType<typeof setInterval> | null = null

      const graphOf = (ctx: AudioContext, noise: AudioBuffer): BeatGraph => {
        if (graph !== null && graph.ctx === ctx) {
          return graph
        }
        const compressor = ctx.createDynamicsCompressor()
        const master = ctx.createGain()
        master.gain.value = music.masterVolume
        master.connect(compressor).connect(ctx.destination)
        graph = { ctx, compressor, master, noise }
        return graph
      }

      const wake: Effect.Effect<void> = silently(
        engine.wake.pipe(
          Effect.flatMap((ctx) =>
            engine.noise(music.shakerSeconds).pipe(
              Effect.flatMap((noise) =>
                Effect.try({
                  try: () => graphOf(ctx, noise),
                  catch: () => new AudioUnavailable({ reason: "failed" })
                })
              )
            )
          )
        )
      )

      const ready = (): BeatGraph | null => (graph !== null && isAudible(graph.ctx) ? graph : null)

      const playBeat = (target: BeatGraph, beat: number, at: number, interval: number) => {
        const { ctx, master: out } = target
        const countIn = beat < config.countIn
        const downbeat = beat % config.beatsPerBar === 0
        if (countIn) {
          tone(ctx, out, { frequency: downbeat ? 1320 : 990, at, peak: 0.28, length: 0.09, type: "sine" })
          return
        }
        tone(ctx, out, { frequency: 58, at, peak: downbeat ? 0.85 : 0.6, length: 0.32, type: "sine", drop: 2.4 })
        tone(ctx, out, { frequency: 1760, at, peak: 0.05, length: 0.03, type: "triangle" })
        shaker(ctx, out, target.noise, at + interval / 2, 0.05)
        const step = beat - config.countIn
        if (downbeat) {
          pad(ctx, out, pick(BeatChords, Math.floor(step / config.beatsPerBar), BeatChords[0]), at, interval * 4)
        }
        marimba(ctx, out, pick(BeatMelody, step, 72), at, step % 2 === 0 ? 0.11 : 0.07)
      }

      const schedule = (): void => {
        const target = ready()
        if (target === null || clock === null || !sound) {
          return
        }
        const current = clock
        const now = performance.now()
        const horizon = now + music.lookahead * 1000
        Result.try({
          try: () => {
            while (beatTime(current, next) <= horizon) {
              const at = beatTime(current, next)
              if (at > lastAt + 1 && at >= now - 30) {
                playBeat(target, next, target.ctx.currentTime + Math.max(0, (at - now) / 1000), current.interval / 1000)
                lastAt = at
              }
              next += 1
            }
          },
          catch: () => new AudioUnavailable({ reason: "failed" })
        })
      }

      const follow = (nextClock: BeatClock, audible: boolean): void => {
        if (clock === null || nextClock.first === 0) {
          lastAt = Number.NEGATIVE_INFINITY
        }
        clock = nextClock
        sound = audible
        next = nextClock.first
        if (graph !== null) {
          graph.master.gain.cancelScheduledValues(graph.ctx.currentTime)
          graph.master.gain.setTargetAtTime(music.masterVolume, graph.ctx.currentTime, 0.05)
        }
        timer ??= setInterval(schedule, music.tickMs)
      }

      const stop = (): void => {
        clock = null
        if (timer !== null) {
          clearInterval(timer)
          timer = null
        }
        if (graph !== null) {
          graph.master.gain.setTargetAtTime(0.0001, graph.ctx.currentTime, 0.15)
        }
      }

      const chime = (kind: TapKind, beat: number): Effect.Effect<void> =>
        silently(
          engine.play((ctx) => {
            if (graph === null || graph.ctx !== ctx || !sound) {
              return
            }
            const at = ctx.currentTime + 0.005
            if (kind === "bloom") {
              marimba(ctx, graph.master, pick(BeatScale, beat, 72) + 12, at, music.chimeVolume)
            } else {
              tone(ctx, graph.master, {
                frequency: 1250,
                at,
                peak: music.chimeVolume * 0.25,
                length: 0.06,
                type: "sine"
              })
            }
          })
        )

      yield* Effect.addFinalizer(() =>
        Effect.suspend(() => {
          stop()
          const closing = graph
          graph = null
          return closing === null ? Effect.void : disconnect(closing.master, closing.compressor)
        })
      )

      return BeatPainterMusic.of({
        follow: (nextClock, audible) => wake.pipe(Effect.andThen(Effect.sync(() => follow(nextClock, audible)))),
        stop: Effect.sync(stop),
        audible: (on) =>
          Effect.sync(() => {
            sound = on
          }),
        chime
      })
    })
  )
}
