import { Command } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Voice } from "../services/voice.ts"
import { LanguageCode } from "../domain/language.ts"

export class SpeakWords extends Command.Service<SpeakWords>()("speech/SpeakWords", {
  args: { words: Schema.String, language: LanguageCode, delay: Schema.optionalKey(Schema.Duration) }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const voice = yield* Voice
      return ({ words, language, delay }) =>
        (delay === undefined ? Effect.void : Effect.sleep(delay)).pipe(
          Effect.andThen(voice.speak(words, language)),
          Effect.catchTag("VoiceUnavailable", () => Effect.void)
        )
    })
  )
}
