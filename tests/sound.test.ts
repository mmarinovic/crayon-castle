import assert from "node:assert/strict"
import { test } from "bun:test"
import { Effect } from "effect"
import { Sound } from "../src/services/sound.ts"

class FakeAudioContext {
  static created: Array<FakeAudioContext> = []
  state: "suspended" | "running" = "suspended"
  currentTime = 0
  destination = {}
  oscillators = 0
  constructor() {
    FakeAudioContext.created.push(this)
  }
  resume() {
    this.state = "running"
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
}

const listeners = new Map<string, () => void>()
Object.assign(globalThis, {
  AudioContext: FakeAudioContext,
  addEventListener: (type: string, listener: () => void) => listeners.set(type, listener)
})

const blip = Effect.runSync(
  Effect.provide(
    Sound.use((sound) => Effect.succeed(sound.blip)),
    Sound.layerWebAudio
  )
)

test("no sound is queued before the child touches the page", () => {
  Effect.runSync(blip)
  assert.equal(FakeAudioContext.created.length, 0)
})

test("a touch wakes the audio, and only running audio plays", async () => {
  listeners.get("pointerdown")!()
  const context = FakeAudioContext.created[0]!
  await Promise.resolve()
  Effect.runSync(blip)
  assert.equal(context.oscillators, 1)
  Effect.runSync(blip)
  assert.equal(context.oscillators, 1, "a second blip right away is dropped")
  await new Promise((resolve) => {
    setTimeout(resolve, 200)
  })
  context.state = "suspended"
  Effect.runSync(blip)
  assert.equal(context.oscillators, 1)
})
