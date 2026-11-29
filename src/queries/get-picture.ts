import { Query } from "@effect/ui"
import { Effect, Schema } from "effect"
import { AppConfig } from "../config.ts"
import { CustomPicturesTag } from "../domain/custom-picture.ts"
import { UnknownPicture } from "../domain/errors.ts"
import { Picture } from "../domain/picture.ts"
import { PictureCatalog } from "../services/picture-catalog.ts"

export class GetPicture extends Query.Service<GetPicture>()("pictures/GetPicture", {
  args: { id: Schema.String },
  staleTime: AppConfig.queryStaleTime,
  success: Picture,
  error: UnknownPicture,
  tags: [CustomPicturesTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const catalog = yield* PictureCatalog
      return ({ id }) => catalog.get(id)
    })
  )
}
