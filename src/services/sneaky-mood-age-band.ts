import { Context, Effect, Layer, Option, Schema } from "effect"
import { StorageKeys } from "../constants/storage-keys.ts"
import { AgeBand } from "../domain/age-band.ts"
import type { StorageError } from "../domain/errors.ts"
import { KeyValueStore } from "./key-value-store.ts"
import type { SneakyMoodGame } from "../domain/castle.ts"

export const SavedAgeBand = Schema.NullOr(AgeBand)

const decodeBand = Schema.decodeUnknownOption(AgeBand)

export class SneakyMoodAgeBand extends Context.Service<
  SneakyMoodAgeBand,
  {
    get(game: SneakyMoodGame): Effect.Effect<AgeBand | null>
    set(game: SneakyMoodGame, band: AgeBand): Effect.Effect<void, StorageError>
  }
>()("games/SneakyMoodAgeBand") {
  static readonly layer = Layer.effect(
    SneakyMoodAgeBand,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      return SneakyMoodAgeBand.of({
        get: (game) =>
          store.get(StorageKeys.sneakyMoodAgeBand(game)).pipe(
            Effect.map((raw) =>
              raw.pipe(
                Option.flatMap(decodeBand),
                Option.getOrElse((): AgeBand | null => null)
              )
            )
          ),
        set: (game, band) => store.set(StorageKeys.sneakyMoodAgeBand(game), band)
      })
    })
  )
}
