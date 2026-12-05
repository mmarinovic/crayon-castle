import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { AudioEngine, silently } from "./audio-engine.ts"

export interface SynthTone {
  readonly frequency: number
  readonly delay: number
  readonly length: number
  readonly type: OscillatorType
  readonly glideTo?: number
  readonly volume?: number
}

interface SynthHiss {
  readonly delay: number
  readonly length: number
  readonly from: number
  readonly to: number
  readonly volume: number
}

export interface SynthSound {
  readonly tones: ReadonlyArray<SynthTone>
  readonly hiss: ReadonlyArray<SynthHiss>
}

const tone = (context: AudioContext, item: SynthTone): void => {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const start = context.currentTime + item.delay
  oscillator.type = item.type
  oscillator.frequency.setValueAtTime(item.frequency, start)
  if (item.glideTo !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(item.glideTo, start + item.length)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(item.volume ?? 0.16, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + item.length)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + item.length + 0.05)
}

const hiss = (context: AudioContext, noise: AudioBuffer, item: SynthHiss): void => {
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  const start = context.currentTime + item.delay
  source.buffer = noise
  filter.type = "bandpass"
  filter.Q.value = 0.9
  filter.frequency.setValueAtTime(item.from, start)
  filter.frequency.exponentialRampToValueAtTime(item.to, start + item.length)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(item.volume, start + 0.03)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + item.length)
  source.connect(filter).connect(gain).connect(context.destination)
  source.start(start)
  source.stop(start + item.length + 0.05)
}

export class ToySynth extends Context.Service<
  ToySynth,
  {
    play(sound: SynthSound): Effect.Effect<void>
  }
>()("feedback/ToySynth") {
  static readonly layer = Layer.effect(
    ToySynth,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      return ToySynth.of({
        play: (sound) =>
          silently(
            Effect.gen(function* () {
              yield* engine.live
              const noise = sound.hiss.length > 0 ? yield* engine.noise(AppConfig.toySynth.noiseSeconds) : null
              yield* engine.play((context) => {
                sound.tones.forEach((item) => tone(context, item))
                if (noise !== null) {
                  sound.hiss.forEach((item) => hiss(context, noise, item))
                }
              })
            })
          )
      })
    })
  )
}
