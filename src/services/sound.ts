import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"

const Pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const
const Fanfare = [523.25, 659.25, 783.99, 1046.5] as const

interface Tone {
  readonly frequency: number
  readonly delay: number
  readonly length: number
  readonly type: OscillatorType
  readonly glideTo?: number
}

export class Sound extends Context.Service<
  Sound,
  {
    readonly blip: Effect.Effect<void>
    readonly pop: Effect.Effect<void>
    readonly fanfare: Effect.Effect<void>
  }
>()("feedback/Sound") {
  static readonly layerWebAudio = Layer.sync(Sound, () => {
    let context: AudioContext | null = null

    const wake = (): void => {
      try {
        context ??= new AudioContext()
        if (context.state !== "running") {
          void context.resume()
        }
      } catch {
        return
      }
    }
    const sleep = (): void => {
      if (context !== null && context.state === "running") {
        void context.suspend()
      }
    }
    for (const type of ["pointerdown", "keydown"] as const) {
      globalThis.addEventListener?.(type, wake, { capture: true, passive: true })
    }
    globalThis.document?.addEventListener("visibilitychange", () => {
      if (globalThis.document.visibilityState === "hidden") {
        sleep()
      }
    })

    let lastCue = Number.NEGATIVE_INFINITY
    const audible = (): boolean =>
      context !== null && context.state === "running" && globalThis.document?.visibilityState !== "hidden"

    const cue = (tones: ReadonlyArray<Tone>): void => {
      if (!audible()) {
        return
      }
      const now = globalThis.performance?.now() ?? Date.now()
      if (now - lastCue < AppConfig.soundCooldown) {
        return
      }
      lastCue = now
      tones.forEach(play)
    }

    const play = (tone: Tone): void => {
      if (context === null) {
        return
      }
      try {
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
      } catch {
        return
      }
    }

    return Sound.of({
      blip: Effect.sync(() =>
        cue([
          {
            frequency: Pentatonic[Math.floor(Math.random() * Pentatonic.length)] ?? Pentatonic[0],
            delay: 0,
            length: 0.25,
            type: "triangle"
          }
        ])
      ),
      pop: Effect.sync(() => cue([{ frequency: 330, delay: 0, length: 0.12, type: "sine", glideTo: 660 }])),
      fanfare: Effect.sync(() =>
        cue(
          Fanfare.map((frequency, index) => ({
            frequency,
            delay: index * 0.12,
            length: index === Fanfare.length - 1 ? 0.6 : 0.2,
            type: "triangle" as const
          }))
        )
      )
    })
  })

  static readonly layerSilent = Layer.succeed(
    Sound,
    Sound.of({ blip: Effect.void, pop: Effect.void, fanfare: Effect.void })
  )
}
