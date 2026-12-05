import { Context, Effect, Layer, Option, Schema, Semaphore } from "effect"
import { AppConfig } from "../config.ts"
import { StorageKeys } from "../constants/storage-keys.ts"
import { CustomPictures, toPicture } from "../domain/custom-picture.ts"
import type { CustomPicture } from "../domain/custom-picture.ts"
import { UnknownPicture } from "../domain/errors.ts"
import { CustomPictureId } from "../domain/ids.ts"
import type { PictureId } from "../domain/ids.ts"
import type { StorageError } from "../domain/errors.ts"
import type { Picture } from "../domain/picture.ts"
import { findPicture } from "../catalog/pictures.ts"
import { KeyValueStore } from "./key-value-store.ts"

const CustomPicturesJson = Schema.fromJsonString(CustomPictures)
const decodeCustomPictures = Schema.decodeUnknownOption(CustomPicturesJson)
const encodeCustomPictures = Schema.encodeSync(CustomPicturesJson)

export const isCustomPictureId = (id: string): boolean => id.startsWith(AppConfig.customPictures.idPrefix)

export class PictureCatalog extends Context.Service<
  PictureCatalog,
  {
    get(id: PictureId): Effect.Effect<Picture, UnknownPicture>
    readonly custom: Effect.Effect<ReadonlyArray<Picture>>
    addCustom(name: string, svg: string): Effect.Effect<Picture, StorageError>
    removeCustom(id: PictureId): Effect.Effect<void, StorageError>
  }
>()("pictures/PictureCatalog") {
  static readonly layer = Layer.effect(
    PictureCatalog,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      const writing = yield* Semaphore.make(1)

      const stored = store.get(StorageKeys.customPictures).pipe(
        Effect.map((raw) =>
          raw.pipe(
            Option.flatMap(decodeCustomPictures),
            Option.getOrElse((): ReadonlyArray<CustomPicture> => [])
          )
        )
      )

      const write = (items: ReadonlyArray<CustomPicture>) =>
        store.set(StorageKeys.customPictures, encodeCustomPictures(items))

      const custom = stored.pipe(Effect.map((items) => items.map(toPicture)))

      const get = (id: PictureId) => {
        const builtIn = findPicture(id)
        if (builtIn) {
          return Effect.succeed(builtIn)
        }
        return stored.pipe(
          Effect.flatMap((items) => {
            const match = items.find((item) => item.id === id)
            return match ? Effect.succeed(toPicture(match)) : Effect.fail(new UnknownPicture({ pictureId: id }))
          })
        )
      }

      const addCustom = (name: string, svg: string) =>
        stored.pipe(
          Effect.flatMap((items) => {
            const item: CustomPicture = {
              _tag: "SvgPicture",
              id: CustomPictureId.make(`${AppConfig.customPictures.idPrefix}${crypto.randomUUID()}`),
              name,
              svg,
              createdAt: Date.now()
            }
            return write([item, ...items].slice(0, AppConfig.customPictures.maxItems)).pipe(Effect.as(toPicture(item)))
          })
        )

      const removeCustom = (id: PictureId) =>
        stored.pipe(Effect.flatMap((items) => write(items.filter((item) => item.id !== id))))

      return PictureCatalog.of({
        get,
        custom,
        addCustom: (...args) => writing.withPermit(addCustom(...args)),
        removeCustom: (...args) => writing.withPermit(removeCustom(...args))
      })
    })
  )
}
