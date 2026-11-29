import { Query } from "@effect/ui"
import { Schema } from "effect"

export const GalleryItem = Schema.Struct({
  id: Schema.String,
  pictureId: Schema.String,
  name: Schema.String,
  savedAt: Schema.Number,
  image: Schema.String
})
export type GalleryItem = typeof GalleryItem.Type

export const GalleryItems = Schema.Array(GalleryItem)

export const GalleryTag = Query.Tag("gallery")
