import { Context, Effect, Layer, Result } from "effect"
import { AppConfig } from "../config.ts"
import type { MoodId } from "../constants/mood-stage.ts"
import { ScaleSteps } from "../engine/mood-stage.ts"
import type { MusicParams, MusicVoice } from "../engine/mood-stage.ts"
import { AudioUnavailable } from "../domain/errors.ts"
import { AudioEngine, disconnect, isAudible, silently } from "./audio-engine.ts"

const config = AppConfig.moodStage.music

const frequencyOf = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)

interface Phrase {
  readonly voice: MusicVoice
  readonly notes: ReadonlyArray<number>
  readonly gap: number
}

const Phrases: Readonly<Record<MoodId, Phrase>> = {
  happy: { voice: "marimba", notes: [60, 64, 67, 72, 76], gap: 0.13 },
  sleepy: { voice: "musicBox", notes: [79, 76, 72, 67], gap: 0.42 },
  spooky: { voice: "pad", notes: [60, 66, 62, 68, 64], gap: 0.3 },
  calm: { voice: "bells", notes: [67, 69, 72, 76, 74], gap: 0.3 },
  party: { voice: "marimba", notes: [67, 72, 67, 76, 72, 79], gap: 0.1 },
  stormy: { voice: "cello", notes: [50, 53, 48, 45], gap: 0.45 }
}

const playNote = (ctx: AudioContext, out: AudioNode, voice: MusicVoice, midi: number, at: number, volume: number) => {
  const frequency = frequencyOf(midi)
  const gain = ctx.createGain()
  gain.connect(out)
  const sustained = voice === "pad" || voice === "cello"
  const attack = sustained ? 0.35 : 0.005
  const length =
    voice === "pad" ? 2.4 : voice === "cello" ? 1.8 : voice === "bells" ? 1.8 : voice === "musicBox" ? 1.1 : 0.8
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  const partials: ReadonlyArray<readonly [number, number, OscillatorType]> =
    voice === "marimba"
      ? [
          [1, 1, "sine"],
          [4, 0.25, "sine"],
          [10, 0.05, "sine"]
        ]
      : voice === "bells"
        ? [
            [1, 1, "sine"],
            [2.76, 0.35, "sine"],
            [5.4, 0.14, "sine"]
          ]
        : voice === "musicBox"
          ? [
              [2, 1, "sine"],
              [4, 0.3, "triangle"]
            ]
          : voice === "cello"
            ? [
                [1, 0.6, "sawtooth"],
                [1.003, 0.4, "triangle"]
              ]
            : [
                [1, 0.6, "triangle"],
                [1.006, 0.5, "triangle"],
                [2, 0.12, "sine"]
              ]
  let target: AudioNode = gain
  if (sustained) {
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = voice === "cello" ? 900 : 1400
    filter.connect(gain)
    target = filter
  }
  for (const [ratio, level, type] of partials) {
    const oscillator = ctx.createOscillator()
    const partialGain = ctx.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency * ratio, at)
    partialGain.gain.value = level
    oscillator.connect(partialGain).connect(target)
    oscillator.start(at)
    oscillator.stop(at + length + 0.05)
  }
}

interface StageGraph {
  readonly ctx: AudioContext
  readonly compressor: DynamicsCompressorNode
  readonly master: GainNode
  readonly tone: BiquadFilterNode
  readonly rain: GainNode
  readonly source: AudioBufferSourceNode
  readonly phrases: GainNode
}

export class MoodStageMusic extends Context.Service<
  MoodStageMusic,
  {
    start(params: MusicParams): Effect.Effect<void>
    update(params: MusicParams): Effect.Effect<void>
    readonly stop: Effect.Effect<void>
    phrase(mood: MoodId): Effect.Effect<void>
  }
>()("think/MoodStageMusic") {
  static readonly layerWebAudio = Layer.effect(
    MoodStageMusic,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      let graph: StageGraph | null = null
      let params: MusicParams | null = null
      let timer: ReturnType<typeof setInterval> | null = null
      let nextTime = 0
      let step = 0
      let degree = 0

      const graphOf = (ctx: AudioContext, rain: AudioBuffer): StageGraph => {
        if (graph !== null && graph.ctx === ctx) {
          return graph
        }
        const compressor = ctx.createDynamicsCompressor()
        const master = ctx.createGain()
        master.gain.value = 0.0001
        const tone = ctx.createBiquadFilter()
        tone.type = "lowpass"
        tone.frequency.value = 2400
        tone.connect(master).connect(compressor).connect(ctx.destination)
        const source = ctx.createBufferSource()
        source.buffer = rain
        source.loop = true
        const band = ctx.createBiquadFilter()
        band.type = "highpass"
        band.frequency.value = 1800
        const rainGain = ctx.createGain()
        rainGain.gain.value = 0
        source.connect(band).connect(rainGain).connect(master)
        source.start()
        const phrases = ctx.createGain()
        phrases.connect(ctx.destination)
        graph = { ctx, compressor, master, tone, rain: rainGain, source, phrases }
        return graph
      }

      const wake: Effect.Effect<StageGraph | null> = engine.wake.pipe(
        Effect.flatMap((ctx) =>
          engine
            .noise(config.rainSeconds)
            .pipe(
              Effect.flatMap((rain) =>
                Effect.try({ try: () => graphOf(ctx, rain), catch: () => new AudioUnavailable({ reason: "failed" }) })
              )
            )
        ),
        Effect.catchTag("AudioUnavailable", () => Effect.succeed(graph))
      )

      const audible = (): boolean => graph !== null && isAudible(graph.ctx)

      const shape = (next: MusicParams): void => {
        if (graph === null) {
          return
        }
        const now = graph.ctx.currentTime
        graph.tone.frequency.setTargetAtTime(next.brightness, now, 0.4)
        graph.rain.gain.setTargetAtTime(next.rain * config.rainVolume, now, 0.6)
      }

      const schedule = (): void => {
        if (!audible() || graph === null || params === null) {
          return
        }
        const ctx = graph.ctx
        const out = graph.tone
        const current = params
        const beat = 60 / current.tempo / 2
        if (nextTime < ctx.currentTime) {
          nextTime = ctx.currentTime + 0.05
        }
        while (nextTime < ctx.currentTime + config.lookahead) {
          const scale = ScaleSteps[current.scale]
          const noteOf = (index: number): number => {
            const octave = Math.floor(index / scale.length)
            const within = ((index % scale.length) + scale.length) % scale.length
            return current.root + octave * 12 + (scale[within] ?? 0)
          }
          const played = Result.try({
            try: () => {
              if (step % 16 === 0) {
                const chord = (step / 16) % 2 === 0 ? 0 : 3
                for (const offset of [0, 2, 4]) {
                  playNote(
                    ctx,
                    out,
                    current.voice === "cello" ? "cello" : "pad",
                    noteOf(chord + offset) - 12,
                    nextTime,
                    0.06
                  )
                }
              }
              const strong = step % 4 === 0
              if (strong || Math.random() < current.density * 0.7) {
                degree = Math.max(0, Math.min(scale.length * 2, degree + Math.round((Math.random() - 0.5) * 4)))
                playNote(ctx, out, current.voice, noteOf(degree), nextTime, strong ? 0.2 : 0.13)
              }
            },
            catch: () => new AudioUnavailable({ reason: "failed" })
          })
          if (Result.isFailure(played)) {
            return
          }
          nextTime += beat
          step += 1
        }
      }

      const start = (next: MusicParams): void => {
        params = next
        shape(next)
        if (graph !== null) {
          graph.master.gain.setTargetAtTime(config.masterVolume, graph.ctx.currentTime, 0.5)
        }
        if (timer === null) {
          step = 0
          nextTime = 0
          timer = setInterval(schedule, config.tickMs)
        }
      }

      const stop = (): void => {
        if (timer !== null) {
          clearInterval(timer)
          timer = null
        }
        params = null
        if (graph !== null) {
          graph.master.gain.setTargetAtTime(0.0001, graph.ctx.currentTime, 0.2)
          graph.rain.gain.setTargetAtTime(0, graph.ctx.currentTime, 0.2)
        }
      }

      const phrase = (mood: MoodId): Effect.Effect<void> =>
        silently(
          engine.play((ctx) => {
            if (graph === null || graph.ctx !== ctx) {
              return
            }
            const motif = Phrases[mood]
            const out = ctx.createGain()
            out.gain.value = config.phraseVolume
            out.connect(graph.phrases)
            const at = ctx.currentTime + 0.03
            motif.notes.forEach((midi, index) => playNote(ctx, out, motif.voice, midi, at + index * motif.gap, 0.3))
          })
        )

      yield* Effect.addFinalizer(() =>
        Effect.suspend(() => {
          stop()
          const closing = graph
          graph = null
          return closing === null
            ? Effect.void
            : silently(
                Effect.try({
                  try: () => closing.source.stop(),
                  catch: () => new AudioUnavailable({ reason: "failed" })
                })
              ).pipe(
                Effect.andThen(
                  disconnect(closing.source, closing.tone, closing.master, closing.compressor, closing.phrases)
                )
              )
        })
      )

      return MoodStageMusic.of({
        start: (next) => wake.pipe(Effect.andThen(Effect.sync(() => start(next)))),
        update: (next) =>
          Effect.sync(() => {
            if (timer !== null) {
              params = next
              shape(next)
            }
          }),
        stop: Effect.sync(stop),
        phrase: (mood) => wake.pipe(Effect.andThen(phrase(mood)))
      })
    })
  )
}
