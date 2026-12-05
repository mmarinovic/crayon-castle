import { Command } from "@effect/ui"
import { Effect, Layer } from "effect"
import { GetSneakyMoodAgeBand, SneakyMoodAgeBandTag } from "../queries/get-sneaky-mood-age-band.ts"
import { AgeBand } from "../domain/age-band.ts"
import { SneakyMoodAgeBand } from "../services/sneaky-mood-age-band.ts"
import { SneakyMoodGame } from "../domain/castle.ts"

export class SaveSneakyMoodAgeBand extends Command.Service<SaveSneakyMoodAgeBand>()("games/SaveSneakyMoodAgeBand", {
  args: { game: SneakyMoodGame, band: AgeBand },
  invalidates: () => [SneakyMoodAgeBandTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const bands = yield* SneakyMoodAgeBand
      return ({ game, band }) =>
        bands
          .set(game, band)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
    })
  )
}

export const SneakyMoodAgeBandLayer = Layer.mergeAll(SaveSneakyMoodAgeBand.layer, GetSneakyMoodAgeBand.layer).pipe(
  Layer.provide(SneakyMoodAgeBand.layer)
)
