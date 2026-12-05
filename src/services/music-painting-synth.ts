import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { AudioEngine, disconnect, silently } from "./audio-engine.ts"
import type { InstrumentId } from "../engine/music-painting.ts"

export interface SynthNote {
  readonly instrument: InstrumentId
  readonly frequency: number
  readonly volume: number
}

interface Partial {
  readonly ratio: number
  readonly level: number
  readonly type: OscillatorType
  readonly decay: number
}

interface Voice {
  readonly partials: ReadonlyArray<Partial>
  readonly attack: number
  readonly length: number
  readonly octave: number
  readonly vibrato?: number
  readonly filter?: { readonly from: number; readonly to: number }
}

const Voices: Record<Exclude<InstrumentId, "drum">, Voice> = {
  piano: {
    partials: [
      { ratio: 1, level: 1, type: "triangle", decay: 1.3 },
      { ratio: 2, level: 0.28, type: "sine", decay: 0.6 },
      { ratio: 3, level: 0.08, type: "sine", decay: 0.3 }
    ],
    attack: 0.006,
    length: 1.4,
    octave: 1
  },
  marimba: {
    partials: [
      { ratio: 1, level: 1, type: "sine", decay: 0.55 },
      { ratio: 4, level: 0.3, type: "sine", decay: 0.08 },
      { ratio: 10, level: 0.06, type: "sine", decay: 0.03 }
    ],
    attack: 0.004,
    length: 0.7,
    octave: 1
  },
  bells: {
    partials: [
      { ratio: 1, level: 1, type: "sine", decay: 1.8 },
      { ratio: 2.76, level: 0.4, type: "sine", decay: 0.9 },
      { ratio: 5.4, level: 0.18, type: "sine", decay: 0.4 }
    ],
    attack: 0.003,
    length: 1.9,
    octave: 2
  },
  flute: {
    partials: [
      { ratio: 1, level: 1, type: "sine", decay: 0.7 },
      { ratio: 2, level: 0.12, type: "triangle", decay: 0.5 }
    ],
    attack: 0.07,
    length: 0.75,
    octave: 2,
    vibrato: 0.012
  },
  harp: {
    partials: [
      { ratio: 1, level: 0.7, type: "sawtooth", decay: 1.1 },
      { ratio: 1, level: 0.5, type: "sine", decay: 1.2 }
    ],
    attack: 0.004,
    length: 1.3,
    octave: 1,
    filter: { from: 4200, to: 700 }
  },
  musicBox: {
    partials: [
      { ratio: 1, level: 1, type: "sine", decay: 0.9 },
      { ratio: 2, level: 0.3, type: "triangle", decay: 0.25 },
      { ratio: 4.2, level: 0.1, type: "sine", decay: 0.12 }
    ],
    attack: 0.002,
    length: 1,
    octave: 4
  },
  kalimba: {
    partials: [
      { ratio: 1, level: 1, type: "sine", decay: 0.9 },
      { ratio: 5.9, level: 0.25, type: "sine", decay: 0.05 },
      { ratio: 3, level: 0.12, type: "square", decay: 0.02 }
    ],
    attack: 0.003,
    length: 1,
    octave: 2
  }
}

const playVoice = (ctx: AudioContext, out: AudioNode, voice: Voice, frequency: number, volume: number) => {
  const start = ctx.currentTime + 0.005
  const base = frequency * (voice.octave / 2)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + voice.attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + voice.length)
  let target: AudioNode = gain
  if (voice.filter !== undefined) {
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.setValueAtTime(voice.filter.from, start)
    filter.frequency.exponentialRampToValueAtTime(voice.filter.to, start + voice.length * 0.4)
    filter.connect(gain)
    target = filter
  }
  gain.connect(out)
  const lfo = voice.vibrato === undefined ? null : ctx.createOscillator()
  const depth = voice.vibrato === undefined ? null : ctx.createGain()
  if (lfo !== null && depth !== null) {
    lfo.frequency.value = 5.2
    depth.gain.value = base * (voice.vibrato ?? 0)
    lfo.connect(depth)
    lfo.start(start)
    lfo.stop(start + voice.length + 0.05)
  }
  for (const partial of voice.partials) {
    const oscillator = ctx.createOscillator()
    const level = ctx.createGain()
    oscillator.type = partial.type
    oscillator.frequency.setValueAtTime(base * partial.ratio, start)
    if (depth !== null) {
      depth.connect(oscillator.frequency)
    }
    level.gain.setValueAtTime(partial.level, start)
    level.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(voice.length, partial.decay))
    oscillator.connect(level).connect(target)
    oscillator.start(start)
    oscillator.stop(start + voice.length + 0.05)
  }
}

const playDrum = (ctx: AudioContext, out: AudioNode, noise: AudioBuffer | null, frequency: number, volume: number) => {
  const start = ctx.currentTime + 0.005
  const pitch = 70 + frequency / 8
  const body = ctx.createOscillator()
  const bodyGain = ctx.createGain()
  body.type = "sine"
  body.frequency.setValueAtTime(pitch * 1.6, start)
  body.frequency.exponentialRampToValueAtTime(pitch * 0.6, start + 0.28)
  bodyGain.gain.setValueAtTime(0.0001, start)
  bodyGain.gain.exponentialRampToValueAtTime(volume * 1.6, start + 0.005)
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4)
  body.connect(bodyGain).connect(out)
  body.start(start)
  body.stop(start + 0.45)
  if (noise !== null) {
    const hiss = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    const hissGain = ctx.createGain()
    hiss.buffer = noise
    band.type = "bandpass"
    band.frequency.value = pitch * 12
    hissGain.gain.setValueAtTime(volume * 0.5, start)
    hissGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12)
    hiss.connect(band).connect(hissGain).connect(out)
    hiss.start(start)
    hiss.stop(start + 0.15)
  }
}

export class MusicPaintingSynth extends Context.Service<
  MusicPaintingSynth,
  {
    play(note: SynthNote): Effect.Effect<void>
    readonly wake: Effect.Effect<void>
  }
>()("paint/MusicPaintingSynth") {
  static readonly layerWebAudio = Layer.effect(
    MusicPaintingSynth,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      let compressor: DynamicsCompressorNode | null = null
      let output: GainNode | null = null

      const outputOf = (ctx: AudioContext): GainNode => {
        if (output === null || output.context !== ctx) {
          compressor = ctx.createDynamicsCompressor()
          output = ctx.createGain()
          output.gain.value = AppConfig.musicPainting.masterVolume
          output.connect(compressor).connect(ctx.destination)
        }
        return output
      }

      yield* Effect.addFinalizer(() => Effect.suspend(() => disconnect(output, compressor)))

      const play = (note: SynthNote): Effect.Effect<void> =>
        silently(
          Effect.gen(function* () {
            yield* engine.live
            const noise =
              note.instrument === "drum"
                ? yield* engine
                    .noise(AppConfig.musicPainting.drumNoiseSeconds)
                    .pipe(Effect.catchTag("AudioUnavailable", () => Effect.succeed(null)))
                : null
            yield* engine.play((ctx) => {
              const out = outputOf(ctx)
              if (note.instrument === "drum") {
                playDrum(ctx, out, noise, note.frequency, note.volume)
              } else {
                playVoice(ctx, out, Voices[note.instrument], note.frequency, note.volume)
              }
            })
          })
        )

      return MusicPaintingSynth.of({
        play,
        wake: silently(engine.wake)
      })
    })
  )
}
