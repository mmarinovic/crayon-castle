import { Context, Effect, Layer, Result } from "effect"
import { AudioUnavailable } from "../domain/errors.ts"
import { AudioWakeEvents, startAudio } from "../platform/audio.ts"

const pageHidden = (): boolean => globalThis.document?.visibilityState === "hidden"

export const isAudible = (context: AudioContext): boolean => context.state === "running" && !pageHidden()

const failed = (): AudioUnavailable => new AudioUnavailable({ reason: "failed" })

export const silently = <A, R>(effect: Effect.Effect<A, AudioUnavailable, R>): Effect.Effect<void, never, R> =>
  effect.pipe(
    Effect.asVoid,
    Effect.catchTag("AudioUnavailable", () => Effect.void)
  )

export const disconnect = (...nodes: ReadonlyArray<AudioNode | null>): Effect.Effect<void> =>
  silently(
    Effect.try({
      try: () => nodes.forEach((node) => node?.disconnect()),
      catch: failed
    })
  )

const fillNoise = (context: AudioContext, seconds: number): AudioBuffer => {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * seconds), context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < data.length; index++) {
    data[index] = Math.random() * 2 - 1
  }
  return buffer
}

export class AudioEngine extends Context.Service<
  AudioEngine,
  {
    readonly wake: Effect.Effect<AudioContext, AudioUnavailable>
    readonly awake: Effect.Effect<AudioContext, AudioUnavailable>
    readonly live: Effect.Effect<AudioContext, AudioUnavailable>
    play<A>(use: (context: AudioContext) => A): Effect.Effect<A, AudioUnavailable>
    noise(seconds: number): Effect.Effect<AudioBuffer, AudioUnavailable>
  }
>()("audio/AudioEngine") {
  static readonly layerWebAudio = Layer.effect(
    AudioEngine,
    Effect.gen(function* () {
      let context: AudioContext | null = null
      let sleeping = false
      const noises = new Map<number, AudioBuffer>()
      const listeners = new AbortController()

      const open = (): Result.Result<AudioContext, AudioUnavailable> =>
        Result.try({
          try: () => {
            context ??= new AudioContext()
            startAudio(context)
            return context
          },
          catch: () => new AudioUnavailable({ reason: "unsupported" })
        })

      const changedVisibility = (): void => {
        if (context === null) {
          return
        }
        if (pageHidden()) {
          if (context.state === "running") {
            sleeping = true
            void context.suspend()
          }
        } else if (sleeping) {
          sleeping = false
          open()
        }
      }

      for (const type of AudioWakeEvents) {
        globalThis.addEventListener?.(type, open, { capture: true, passive: true, signal: listeners.signal })
      }
      globalThis.document?.addEventListener("visibilitychange", changedVisibility, { signal: listeners.signal })

      yield* Effect.addFinalizer(() =>
        Effect.suspend(() => {
          listeners.abort()
          const closing = context
          context = null
          noises.clear()
          return closing === null
            ? Effect.void
            : silently(Effect.tryPromise({ try: () => closing.close(), catch: failed }))
        })
      )

      const wake = Effect.suspend(() => Effect.fromResult(open()))

      const live = Effect.suspend(() =>
        context !== null && isAudible(context)
          ? Effect.succeed(context)
          : Effect.fail(new AudioUnavailable({ reason: "asleep" }))
      )

      const awake = wake.pipe(
        Effect.filterOrFail(
          () => !pageHidden(),
          () => new AudioUnavailable({ reason: "asleep" })
        )
      )

      const play = <A>(use: (context: AudioContext) => A): Effect.Effect<A, AudioUnavailable> =>
        live.pipe(Effect.flatMap((ready) => Effect.try({ try: () => use(ready), catch: failed })))

      const noise = (seconds: number): Effect.Effect<AudioBuffer, AudioUnavailable> =>
        Effect.suspend(() => {
          const kept = noises.get(seconds)
          if (kept !== undefined) {
            return Effect.succeed(kept)
          }
          const current = context
          return current === null
            ? Effect.fail(new AudioUnavailable({ reason: "asleep" }))
            : Effect.try({ try: () => fillNoise(current, seconds), catch: failed }).pipe(
                Effect.tap((buffer) => Effect.sync(() => noises.set(seconds, buffer)))
              )
        })

      return AudioEngine.of({ wake, awake, live, play, noise })
    })
  )
}
