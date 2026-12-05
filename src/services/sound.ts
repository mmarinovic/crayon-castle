import { Clock, Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { AudioEngine, silently } from "./audio-engine.ts"

const Pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const
const Fanfare = [523.25, 659.25, 783.99, 1046.5] as const
const TapNotes = [659.25, 783.99, 880] as const

interface Tone {
  readonly frequency: number
  readonly delay: number
  readonly length: number
  readonly type: OscillatorType
  readonly glideTo?: number
}

const play = (context: AudioContext, tone: Tone): void => {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const start = context.currentTime + tone.delay
  oscillator.type = tone.type
  oscillator.frequency.setValueAtTime(tone.frequency, start)
  if (tone.glideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(tone.glideTo, start + tone.length)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.18, start + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.length)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + tone.length + 0.05)
}

export class Sound extends Context.Service<
  Sound,
  {
    readonly blip: Effect.Effect<void>
    readonly pop: Effect.Effect<void>
    readonly fanfare: Effect.Effect<void>
    readonly tap: Effect.Effect<void>
  }
>()("feedback/Sound") {
  static readonly layerWebAudio = Layer.effect(
    Sound,
    Effect.gen(function* () {
      const engine = yield* AudioEngine
      let lastCue = Number.NEGATIVE_INFINITY
      let lastTap = Number.NEGATIVE_INFINITY

      const cue = (tones: () => ReadonlyArray<Tone>): Effect.Effect<void> =>
        silently(
          Effect.gen(function* () {
            const now = yield* Clock.currentTimeMillis
            yield* engine.live
            if (now - lastCue < AppConfig.soundCooldownMs) {
              return
            }
            lastCue = now
            yield* engine.play((ready) => tones().forEach((tone) => play(ready, tone)))
          })
        )

      const tap = silently(
        Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis
          yield* engine.live
          if (now - lastTap < AppConfig.tapSound.cooldownMs) {
            return
          }
          lastTap = now
          const note = TapNotes[Math.floor(Math.random() * TapNotes.length)] ?? TapNotes[0]
          yield* engine.play((ready) =>
            play(ready, {
              frequency: note,
              delay: 0,
              length: AppConfig.tapSound.length,
              type: "sine",
              glideTo: note * AppConfig.tapSound.glide
            })
          )
        })
      )

      return Sound.of({
        tap,
        blip: cue(() => [
          {
            frequency: Pentatonic[Math.floor(Math.random() * Pentatonic.length)] ?? Pentatonic[0],
            delay: 0,
            length: 0.25,
            type: "triangle"
          }
        ]),
        pop: cue(() => [{ frequency: 330, delay: 0, length: 0.12, type: "sine", glideTo: 660 }]),
        fanfare: cue(() =>
          Fanfare.map((frequency, index) => ({
            frequency,
            delay: index * 0.12,
            length: index === Fanfare.length - 1 ? 0.6 : 0.2,
            type: "triangle" as const
          }))
        )
      })
    })
  )
}
