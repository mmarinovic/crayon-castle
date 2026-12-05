import { Context, Effect, Layer, Option, Schema } from "effect"
import { StorageKeys } from "../constants/storage-keys.ts"
import type { StorageError } from "../domain/errors.ts"
import { DefaultPreferences, Preferences, StoredPreferences } from "../domain/preferences.ts"
import { detectLanguage } from "../i18n/text.ts"
import { KeyValueStore } from "./key-value-store.ts"

const decodePreferences = Schema.decodeUnknownOption(Schema.fromJsonString(StoredPreferences))
const encodePreferences = Schema.encodeSync(Schema.fromJsonString(Preferences))

const browserLanguage = () => detectLanguage(globalThis.navigator?.languages ?? [])

export class PreferencesStore extends Context.Service<
  PreferencesStore,
  {
    readonly load: Effect.Effect<Preferences>
    save(preferences: Preferences): Effect.Effect<void, StorageError>
  }
>()("preferences/PreferencesStore") {
  static readonly layer = Layer.effect(
    PreferencesStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore

      const load = store.get(StorageKeys.preferences).pipe(
        Effect.map((raw) =>
          raw.pipe(
            Option.flatMap(decodePreferences),
            Option.match({
              onNone: (): Preferences => ({ ...DefaultPreferences, language: browserLanguage() }),
              onSome: (stored): Preferences => ({ ...stored, language: stored.language ?? browserLanguage() })
            })
          )
        )
      )

      const save = (preferences: Preferences) => store.set(StorageKeys.preferences, encodePreferences(preferences))

      return PreferencesStore.of({ load, save })
    })
  )
}
