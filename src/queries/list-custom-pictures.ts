import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { CustomPicturesTag } from "../domain/custom-picture.ts"
import { Picture } from "../domain/picture.ts"
import { PictureCatalog } from "../services/picture-catalog.ts"

export class ListCustomPictures extends Query.Service<ListCustomPictures>()("pictures/ListCustomPictures", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: Schema.Array(Picture),
  tags: [CustomPicturesTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      return () => catalog.custom
    })
  )
}
