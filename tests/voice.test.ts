import assert from "node:assert/strict"
import { afterEach, test } from "bun:test"
import { Effect, Exit } from "effect"
import { Voice } from "../src/services/voice.ts"

interface FakeVoice {
  readonly lang: string
  readonly name: string
  readonly localService: boolean
  readonly default: boolean
}

interface Spoken {
  readonly text: string
  readonly lang: string
  readonly voice: string
}

const SpeechGlobals = ["speechSynthesis", "SpeechSynthesisUtterance"] as const
const saved = SpeechGlobals.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))

class FakeUtterance {
  text: string
  lang = ""
  voice: FakeVoice | null = null
  rate = 1
  pitch = 1
  constructor(text: string) {
    this.text = text
  }
}

const installSpeech = (voices: ReadonlyArray<FakeVoice>): Array<Spoken> => {
  const spoken: Array<Spoken> = []
  Object.defineProperty(globalThis, "SpeechSynthesisUtterance", {
    value: FakeUtterance,
    configurable: true,
    writable: true
  })
  Object.defineProperty(globalThis, "speechSynthesis", {
    value: {
      getVoices: () => voices,
      cancel: () => undefined,
      speak: (utterance: FakeUtterance) => {
        spoken.push({ text: utterance.text, lang: utterance.lang, voice: utterance.voice?.name ?? "" })
      }
    },
    configurable: true,
    writable: true
  })
  return spoken
}

afterEach(() => {
  SpeechGlobals.forEach((name, index) => {
    const descriptor = saved[index]
    if (descriptor === undefined) {
      Reflect.deleteProperty(globalThis, name)
    } else {
      Object.defineProperty(globalThis, name, descriptor)
    }
  })
})

const run = <A, E>(effect: Effect.Effect<A, E, Voice>) =>
  Effect.runPromiseExit(effect.pipe(Effect.provide(Voice.layerBrowser)))

test("each utterance picks a voice for its own language", async () => {
  const spoken = installSpeech([
    { lang: "en-US", name: "Sam", localService: true, default: true },
    { lang: "hr-HR", name: "Lana", localService: true, default: false }
  ])
  const exit = await run(
    Effect.gen(function* () {
      const voice = yield* Voice
      yield* voice.speak("Find red!", "en")
      yield* voice.speak("crvena", "hr")
      yield* voice.speak("red", "en")
    })
  )
  assert.ok(Exit.isSuccess(exit))
  assert.deepEqual(spoken, [
    { text: "Find red!", lang: "en-US", voice: "Sam" },
    { text: "crvena", lang: "hr-HR", voice: "Lana" },
    { text: "red", lang: "en-US", voice: "Sam" }
  ])
})

test("a language with no voice is unavailable and isn't spoken in another voice", async () => {
  const spoken = installSpeech([{ lang: "en-GB", name: "Kate", localService: true, default: true }])
  const available = await run(
    Effect.gen(function* () {
      const voice = yield* Voice
      return [yield* voice.available("en"), yield* voice.available("hr")] as const
    })
  )
  assert.deepEqual(Exit.isSuccess(available) ? available.value : null, [true, false])
  const exit = await run(
    Effect.gen(function* () {
      const voice = yield* Voice
      yield* voice.speak("crvena", "hr")
    })
  )
  assert.ok(Exit.isFailure(exit))
  assert.deepEqual(spoken, [])
})
