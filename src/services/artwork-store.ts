import { Context, Effect, Layer, Option, Schema } from "effect"
import { StorageKeys } from "../constants/storage-keys.ts"
import { isBlankArtwork } from "../domain/artwork.ts"
import type { Artwork, StartedArtwork } from "../domain/artwork.ts"
import type { Picture } from "../domain/picture.ts"
import type { StorageError, StorageUnavailable } from "../domain/errors.ts"
import { KeyValueStore } from "./key-value-store.ts"
import type { PictureId } from "../domain/ids.ts"

const VersionsJson = Schema.fromJsonString(Schema.Record(Schema.String, Schema.String))
const decodeVersions = Schema.decodeUnknownOption(VersionsJson)
const encodeVersions = Schema.encodeSync(VersionsJson)

export class ArtworkStore extends Context.Service<
  ArtworkStore,
  {
    load(pictureId: PictureId): Effect.Effect<Artwork>
    save(pictureId: PictureId, artwork: Artwork): Effect.Effect<void, StorageError>
    remove(pictureId: PictureId): Effect.Effect<void, StorageUnavailable>
    started(pictureIds: ReadonlyArray<PictureId>): Effect.Effect<StartedArtwork>
    forgetChanged(pictures: ReadonlyArray<Pick<Picture, "id" | "version">>): Effect.Effect<void, StorageError>
  }
>()("artwork/ArtworkStore") {
  static readonly layer = Layer.effect(
    ArtworkStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore

      const read = (key: string) => store.get(key).pipe(Effect.map(Option.getOrNull))
      const write = (key: string, value: string | null) => (value === null ? store.remove(key) : store.set(key, value))

      const load = (pictureId: PictureId) =>
        Effect.all({
          paint: read(StorageKeys.paint(pictureId)),
          ink: read(StorageKeys.ink(pictureId)),
          stickers: read(StorageKeys.stickers(pictureId))
        })

      const save = (pictureId: PictureId, artwork: Artwork) =>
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

      const remove = (pictureId: PictureId) =>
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

      const started = (pictureIds: ReadonlyArray<PictureId>) =>
        Effect.forEach(pictureIds, (id) => load(id).pipe(Effect.map((artwork) => [id, artwork] as const))).pipe(
          Effect.map((entries) => Object.fromEntries(entries.filter(([, artwork]) => !isBlankArtwork(artwork))))
        )

      const forgetChanged = (pictures: ReadonlyArray<Pick<Picture, "id" | "version">>) =>
        Effect.gen(function* () {
          const known = Option.flatMap(yield* store.get(StorageKeys.artVersions), decodeVersions).pipe(
            Option.getOrElse((): Readonly<Record<string, string>> => ({}))
          )
          const changed = pictures.flatMap((picture) =>
            known[picture.id] !== undefined && known[picture.id] !== picture.version ? [picture.id] : []
          )
          yield* Effect.forEach(changed, remove, { discard: true })
          yield* store.set(
            StorageKeys.artVersions,
            encodeVersions(Object.fromEntries(pictures.map((picture) => [picture.id, picture.version])))
          )
        })

      return ArtworkStore.of({ load, save, remove, started, forgetChanged })
    })
  )
}
