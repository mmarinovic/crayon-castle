import { Context, Duration, Effect, Layer } from "effect"
import { AppConfig } from "../config.ts"
import { VoiceUnavailable } from "../domain/errors.ts"
import type { LanguageCode } from "../domain/language.ts"

const config = AppConfig.voice

const baseLanguage = (tag: string): string => tag.toLowerCase().replace("_", "-").split("-")[0] ?? ""

const synthesis = (): SpeechSynthesis | null =>
  typeof globalThis.speechSynthesis === "object" && typeof globalThis.SpeechSynthesisUtterance === "function"
    ? globalThis.speechSynthesis
    : null

const localVoice = (
  voices: ReadonlyArray<SpeechSynthesisVoice>,
  language: LanguageCode
): SpeechSynthesisVoice | null => {
  const matching = voices.filter((voice) => voice.localService && baseLanguage(voice.lang) === baseLanguage(language))
  return matching.find((voice) => voice.default) ?? matching[0] ?? null
}

const voices = (tries: number): Effect.Effect<ReadonlyArray<SpeechSynthesisVoice>> =>
  Effect.suspend(() => {
    const speech = synthesis()
    if (speech === null) {
      return Effect.succeed([])
    }
    const list = speech.getVoices()
    return list.length > 0 || tries <= 0
      ? Effect.succeed(list)
      : Effect.sleep(Duration.millis(config.waitMs)).pipe(Effect.flatMap(() => voices(tries - 1)))
  })

const voiceFor = (language: LanguageCode): Effect.Effect<SpeechSynthesisVoice | null> =>
  voices(config.tries).pipe(Effect.map((list) => localVoice(list, language)))

const say = (
  text: string,
  language: LanguageCode,
  voice: SpeechSynthesisVoice | null
): Effect.Effect<void, VoiceUnavailable> =>
  Effect.suspend(() => {
    const speech = synthesis()
    if (speech === null || voice === null) {
      return Effect.fail(new VoiceUnavailable({ language }))
    }
    return Effect.try({
      try: () => {
        speech.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.voice = voice
        utterance.lang = voice.lang
        utterance.rate = config.rate
        utterance.pitch = config.pitch
        speech.speak(utterance)
      },
      catch: () => new VoiceUnavailable({ language })
    })
  })

export class Voice extends Context.Service<
  Voice,
  {
    available(language: LanguageCode): Effect.Effect<boolean>
    speak(text: string, language: LanguageCode): Effect.Effect<void, VoiceUnavailable>
  }
>()("speech/Voice") {
  static readonly layerBrowser = Layer.succeed(
    Voice,
    Voice.of({
      available: (language) => voiceFor(language).pipe(Effect.map((voice) => voice !== null)),
      speak: (text, language) => voiceFor(language).pipe(Effect.flatMap((voice) => say(text, language, voice)))
    })
  )
}
