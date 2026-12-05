import { Query } from "@effect/ui"
import { Effect, Option, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { SeasonalThemes } from "../catalog/packs.ts"
import { StorageKeys } from "../constants/storage-keys.ts"
import { Picture } from "../domain/picture.ts"
import { dayKey, pickPictureOfTheDay } from "../catalog/picture-of-the-day.ts"
import { findPicture, Pictures } from "../catalog/pictures.ts"
import { ArtworkStore } from "../services/artwork-store.ts"
import { GalleryStore } from "../services/gallery-store.ts"
import { KeyValueStore } from "../services/key-value-store.ts"
import { PictureId } from "../domain/ids.ts"

const DailyPick = Schema.fromJsonString(Schema.Struct({ day: Schema.String, pictureId: PictureId }))
const decodePick = Schema.decodeUnknownOption(DailyPick)
const encodePick = Schema.encodeSync(DailyPick)

export class GetPictureOfTheDay extends Query.Service<GetPictureOfTheDay>()("library/GetPictureOfTheDay", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: Schema.NullOr(Picture)
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      const artworks = yield* ArtworkStore
      const gallery = yield* GalleryStore
      return () =>
        Effect.gen(function* () {
          const day = dayKey(new Date())
          const kept = Option.flatMap(yield* store.get(StorageKeys.pictureOfTheDay), decodePick).pipe(
            Option.filter((pick) => pick.day === day),
            Option.flatMap((pick) => Option.fromNullishOr(findPicture(pick.pictureId)))
          )
          if (Option.isSome(kept)) {
            return kept.value
          }
          const started = yield* artworks.started(Pictures.map((picture) => picture.id))
          const finished = new Set((yield* gallery.list).map((item) => item.pictureId))
          const picked = pickPictureOfTheDay(
            Pictures,
            day,
            (id) => started[id] !== undefined || finished.has(id),
            SeasonalThemes
          )
          if (picked === undefined) {
            return null
          }
          yield* store
            .set(StorageKeys.pictureOfTheDay, encodePick({ day, pictureId: picked.id }))
            .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
          return picked
        })
    })
  )
}
