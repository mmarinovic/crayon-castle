import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { Voice } from "../services/voice.ts"
import { LanguageCode } from "../domain/language.ts"

export class HasVoice extends Query.Service<HasVoice>()("speech/HasVoice", {
  args: { language: LanguageCode },
  staleTime: AppConfig.queryStaleTimeMs,
  success: Schema.Boolean
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const voice = yield* Voice
      return ({ language }) => voice.available(language)
    })
  )
}
