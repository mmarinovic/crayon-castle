import { Query } from "@effect/ui"
import { Schema } from "effect"
import { GalleryItemId, PictureId } from "./ids.ts"
import type { CastleAppId } from "./castle.ts"

export const GalleryItem = Schema.Struct({
  id: GalleryItemId,
  pictureId: PictureId,
  name: Schema.String,
  savedAt: Schema.Number,
  image: Schema.String
})
export type GalleryItem = typeof GalleryItem.Type

export const GalleryItems = Schema.Array(GalleryItem)

export const GalleryTag = Query.Tag("gallery")

export const appPictureId = (app: CastleAppId): PictureId => PictureId.make(app)
