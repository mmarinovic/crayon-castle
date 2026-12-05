import { Query } from "@effect/ui"
import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { MyStickers, MyStickerStore } from "../services/my-sticker-store.ts"

export const MyStickersTag = Query.Tag("my-stickers")

export class ListMyStickers extends Query.Service<ListMyStickers>()("stickers/ListMyStickers", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: MyStickers,
  tags: [MyStickersTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* MyStickerStore
      return () => store.list
    })
  )
}
