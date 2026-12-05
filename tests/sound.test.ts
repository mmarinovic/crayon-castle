import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { AppConfig } from "../src/config.ts"
import { AudioEngine } from "../src/services/audio-engine.ts"
import { Sound } from "../src/services/sound.ts"

const realAudio = { AudioContext: globalThis.AudioContext, addEventListener: globalThis.addEventListener }

class FakeAudioContext {
  state: "suspended" | "running" = "suspended"
  currentTime = 0
  sampleRate = 44_100
  destination = {}
  oscillators = 0
  resume() {
    this.state = "running"
    return Promise.resolve()
  }
  suspend() {
    this.state = "suspended"
    return Promise.resolve()
  }
  createOscillator() {
    this.oscillators++
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }
    return { type: "sine", frequency: param, connect: (node: unknown) => node, start() {}, stop() {} }
  }
  createGain() {
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }
    return { gain: param, connect: (node: unknown) => node }
  }
  createBuffer() {
    return {}
  }
  createBufferSource() {
    return { buffer: null, connect: (node: unknown) => node, start() {} }
  }
}

interface FakeAudio {
  readonly contexts: Array<FakeAudioContext>
  readonly touch: () => void
  readonly saved: Pick<typeof globalThis, "AudioContext" | "addEventListener">
}

const fakeAudio = Effect.acquireRelease(
  Effect.sync((): FakeAudio => {
    const contexts: Array<FakeAudioContext> = []
    const listeners = new Map<string, () => void>()
    const saved = { AudioContext: globalThis.AudioContext, addEventListener: globalThis.addEventListener }
    Object.assign(globalThis, {
      AudioContext: class extends FakeAudioContext {
        constructor() {
          super()
          contexts.push(this)
        }
      },
      addEventListener: (type: string, listener: () => void) => listeners.set(type, listener)
    })
    return { contexts, touch: () => listeners.get("pointerdown")?.(), saved }
  }),
  (audio) => Effect.sync(() => Object.assign(globalThis, audio.saved))
)

const withSound = <A>(body: (sound: Sound["Service"], audio: FakeAudio) => Effect.Effect<A>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const audio = yield* fakeAudio
      return yield* Sound.use((sound) => body(sound, audio)).pipe(
        Effect.provide(Sound.layerWebAudio.pipe(Layer.provide(AudioEngine.layerWebAudio)))
      )
    }).pipe(Effect.scoped, Effect.provide(TestClock.layer()))
  )

test("no sound is queued before the child touches the page", () =>
  withSound((sound, audio) =>
    Effect.gen(function* () {
      yield* sound.blip
      assert.equal(audio.contexts.length, 0)
    })
  ))

test("a touch wakes the audio, a quick second cue is dropped, and suspended audio stays quiet", () =>
  withSound((sound, audio) =>
    Effect.gen(function* () {
      audio.touch()
      const context = audio.contexts[0]
      assert.ok(context !== undefined)
      assert.equal(context.state, "running")
      yield* sound.blip
      assert.equal(context.oscillators, 1)
      yield* sound.pop
      assert.equal(context.oscillators, 1, "a second cue right away is dropped")
      yield* TestClock.adjust(AppConfig.soundCooldownMs)
      yield* sound.pop
      assert.equal(context.oscillators, 2, "a cue after the cooldown plays")
      yield* TestClock.adjust(AppConfig.soundCooldownMs)
      context.state = "suspended"
      yield* sound.blip
      assert.equal(context.oscillators, 2)
    })
  ))

test("the fake audio is taken away after each test", () => {
  assert.equal(globalThis.AudioContext, realAudio.AudioContext)
  assert.equal(globalThis.addEventListener, realAudio.addEventListener)
})
