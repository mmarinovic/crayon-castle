import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { TintChord, TintTones } from "../constants/tint-scale.ts"
import { AudioUnavailable } from "../domain/errors.ts"
import { AudioEngine, silently } from "./audio-engine.ts"
import { clamp } from "../engine/geometry.ts"

const config = AppConfig.tintScale

const ring = (audio: AudioContext, frequency: number, delay: number, length: number, glide: number): void => {
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  const start = audio.currentTime + delay
  oscillator.type = "sine"
  oscillator.frequency.setValueAtTime(frequency * glide, start)
  oscillator.frequency.exponentialRampToValueAtTime(frequency, start + 0.06)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(config.toneVolume, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(start)
  oscillator.stop(start + length + 0.05)
}

export class TintScaleTones extends Context.Service<
  TintScaleTones,
  {
    plop(height: number): Effect.Effect<void>
    readonly chord: Effect.Effect<void>
  }
>()("think/TintScaleTones") {
  static readonly layer = Layer.effect(
    TintScaleTones,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      const sound = (play: (audio: AudioContext) => void): Effect.Effect<void> =>
        silently(
          engine.awake.pipe(
            Effect.flatMap((audio) =>
              Effect.try({
                try: () => play(audio),
                catch: () => new AudioUnavailable({ reason: "failed" })
              })
            )
          )
        )
      return TintScaleTones.of({
        plop: (height) =>
          sound((audio) => {
            const step = Math.round(clamp(height, 0, 1) * (TintTones.length - 1))
            ring(audio, TintTones[step] ?? TintTones[0], 0, config.plopLength, 0.6)
          }),
        chord: sound((audio) =>
          TintChord.forEach((frequency, index) => ring(audio, frequency, index * 0.07, config.chordLength, 1))
        )
      })
    })
  )
}
