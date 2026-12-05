import { Context, Effect, Layer, Option, Schema, Semaphore } from "effect"
import { AppConfig } from "../config.ts"
import { StorageKeys } from "../constants/storage-keys.ts"
import type { StorageError } from "../domain/errors.ts"
import { StickerId } from "../domain/ids.ts"
import { KeyValueStore } from "./key-value-store.ts"

export const MySticker = Schema.Struct({
  id: StickerId,
  image: Schema.String,
  madeAt: Schema.Number
})
export type MySticker = typeof MySticker.Type

export const MyStickers = Schema.Array(MySticker)

const MyStickersJson = Schema.fromJsonString(MyStickers)
const decodeStickers = Schema.decodeUnknownOption(MyStickersJson)
const encodeStickers = Schema.encodeSync(MyStickersJson)

export const isMyStickerId = (id: StickerId): boolean => id.startsWith(AppConfig.stickerMaker.idPrefix)

export interface AddedSticker {
  readonly droppedOldest: boolean
}

export class MyStickerStore extends Context.Service<
  MyStickerStore,
  {
    readonly list: Effect.Effect<ReadonlyArray<MySticker>>
    add(sticker: MySticker): Effect.Effect<AddedSticker, StorageError>
    remove(id: StickerId): Effect.Effect<void, StorageError>
  }
>()("stickers/MyStickerStore") {
  static readonly layer = Layer.effect(
    MyStickerStore,
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      const writing = yield* Semaphore.make(1)

      const list = store.get(StorageKeys.myStickers).pipe(
        Effect.map((raw) =>
          raw.pipe(
            Option.flatMap(decodeStickers),
            Option.getOrElse((): ReadonlyArray<MySticker> => [])
          )
        )
      )

      const write = (stickers: ReadonlyArray<MySticker>) => store.set(StorageKeys.myStickers, encodeStickers(stickers))

      const keepFitting = (
        stickers: ReadonlyArray<MySticker>,
        droppedOldest: boolean
      ): Effect.Effect<AddedSticker, StorageError> =>
        write(stickers).pipe(
          Effect.as({ droppedOldest }),
          Effect.catchTag("StorageFull", (full) =>
            stickers.length > 1 ? keepFitting(stickers.slice(0, -1), true) : Effect.fail(full)
          )
        )

      const add = (sticker: MySticker) =>
        list.pipe(
          Effect.flatMap((stickers) => {
            const next = [sticker, ...stickers.filter((item) => item.id !== sticker.id)]
            return keepFitting(
              next.slice(0, AppConfig.stickerMaker.maxStickers),
              next.length > AppConfig.stickerMaker.maxStickers
            )
          })
        )

      const remove = (id: StickerId) =>
        list.pipe(Effect.flatMap((stickers) => write(stickers.filter((sticker) => sticker.id !== id))))

      return MyStickerStore.of({
        list,
        add: (...args) => writing.withPermit(add(...args)),
        remove: (...args) => writing.withPermit(remove(...args))
      })
    })
  )
}
