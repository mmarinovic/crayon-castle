import { Context, Effect, Layer, Option, Schema } from "effect"
import { StorageKeys } from "../constants/storage-keys.ts"
import { isBlankArtwork } from "../domain/artwork.ts"
import type { Artwork, StartedArtwork } from "../domain/artwork.ts"
import type { StorageFull } from "../domain/errors.ts"
import { KeyValueStore } from "./key-value-store.ts"

const VersionsJson = Schema.fromJsonString(Schema.Record(Schema.String, Schema.String))
const decodeVersions = Schema.decodeUnknownOption(VersionsJson)
const encodeVersions = Schema.encodeSync(VersionsJson)

export class ArtworkStore extends Context.Service<
  ArtworkStore,
  {
    load(pictureId: string): Effect.Effect<Artwork>
    save(pictureId: string, artwork: Artwork): Effect.Effect<void, StorageFull>
    remove(pictureId: string): Effect.Effect<void>
    started(pictureIds: ReadonlyArray<string>): Effect.Effect<StartedArtwork>
    forgetChanged(versions: Readonly<Record<string, string>>): Effect.Effect<void>
  }
>()("artwork/ArtworkStore") {
  static readonly layer = Layer.effect(
    ArtworkStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore

      const read = (key: string) => store.get(key).pipe(Effect.map(Option.getOrNull))
      const write = (key: string, value: string | null) => (value === null ? store.remove(key) : store.set(key, value))

      const load = (pictureId: string) =>
        Effect.all({
          paint: read(StorageKeys.paint(pictureId)),
          ink: read(StorageKeys.ink(pictureId)),
          stickers: read(StorageKeys.stickers(pictureId))
        })

      const save = (pictureId: string, artwork: Artwork) =>
        Effect.all(
          [
            write(StorageKeys.paint(pictureId), artwork.paint),
            write(StorageKeys.ink(pictureId), artwork.ink),
            write(StorageKeys.stickers(pictureId), artwork.stickers)
          ],
          {
            discard: true
          }
        )

      const remove = (pictureId: string) =>
        Effect.all(
          [
            store.remove(StorageKeys.paint(pictureId)),
            store.remove(StorageKeys.ink(pictureId)),
            store.remove(StorageKeys.stickers(pictureId))
          ],
          {
            discard: true
          }
        )

      const started = (pictureIds: ReadonlyArray<string>) =>
        Effect.forEach(pictureIds, (id) => load(id).pipe(Effect.map((artwork) => [id, artwork] as const))).pipe(
          Effect.map((entries) => Object.fromEntries(entries.filter(([, artwork]) => !isBlankArtwork(artwork))))
        )

      const forgetChanged = (versions: Readonly<Record<string, string>>) =>
        Effect.gen(function* () {
          const known = Option.flatMap(yield* store.get(StorageKeys.artVersions), decodeVersions).pipe(
            Option.getOrElse(() => ({}) as Record<string, string>)
          )
          const changed = Object.keys(versions).filter((id) => known[id] !== undefined && known[id] !== versions[id])
          yield* Effect.forEach(changed, remove, { discard: true })
          yield* store.set(StorageKeys.artVersions, encodeVersions({ ...versions })).pipe(Effect.ignore)
        })

      return ArtworkStore.of({ load, save, remove, started, forgetChanged })
    })
  )
}
