import { Context, Effect, Layer, Option, Schema, Semaphore } from "effect"
import { AppConfig } from "../config.ts"
import { StorageKeys } from "../constants/storage-keys.ts"
import type { StorageError } from "../domain/errors.ts"
import { GalleryItems } from "../domain/gallery.ts"
import type { GalleryItem } from "../domain/gallery.ts"
import { KeyValueStore } from "./key-value-store.ts"
import type { GalleryItemId } from "../domain/ids.ts"

const GalleryJson = Schema.fromJsonString(GalleryItems)
const decodeGallery = Schema.decodeUnknownOption(GalleryJson)
const encodeGallery = Schema.encodeSync(GalleryJson)

export interface AddedToGallery {
  readonly droppedOldest: boolean
}

export class GalleryStore extends Context.Service<
  GalleryStore,
  {
    readonly list: Effect.Effect<ReadonlyArray<GalleryItem>>
    add(item: GalleryItem): Effect.Effect<AddedToGallery, StorageError>
    remove(id: GalleryItemId): Effect.Effect<void, StorageError>
  }
>()("gallery/GalleryStore") {
  static readonly layer = Layer.effect(
    GalleryStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      const writing = yield* Semaphore.make(1)

      const list = store.get(StorageKeys.gallery).pipe(
        Effect.map((raw) =>
          raw.pipe(
            Option.flatMap(decodeGallery),
            Option.getOrElse((): ReadonlyArray<GalleryItem> => [])
          )
        )
      )

      const write = (items: ReadonlyArray<GalleryItem>) => store.set(StorageKeys.gallery, encodeGallery(items))

      const keepFitting = (
        items: ReadonlyArray<GalleryItem>,
        droppedOldest: boolean
      ): Effect.Effect<AddedToGallery, StorageError> =>
        write(items).pipe(
          Effect.as({ droppedOldest }),
          Effect.catchTag("StorageFull", (full) =>
            items.length > 1 ? keepFitting(items.slice(0, -1), true) : Effect.fail(full)
          )
        )

      const add = (item: GalleryItem) =>
        list.pipe(
          Effect.flatMap((items) => {
            const next = [item, ...items]
            return keepFitting(next.slice(0, AppConfig.gallery.maxItems), next.length > AppConfig.gallery.maxItems)
          })
        )

      const remove = (id: GalleryItemId) =>
        list.pipe(Effect.flatMap((items) => write(items.filter((item) => item.id !== id))))

      return GalleryStore.of({
        list,
        add: (...args) => writing.withPermit(add(...args)),
        remove: (...args) => writing.withPermit(remove(...args))
      })
    })
  )
}
