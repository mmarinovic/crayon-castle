import { Query } from "@effect/ui"
import { AppConfig } from "../config.ts"
import { Effect } from "effect"
import { GalleryItems, GalleryTag } from "../domain/gallery.ts"
import { GalleryStore } from "../services/gallery-store.ts"

export class ListGallery extends Query.Service<ListGallery>()("gallery/ListGallery", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: GalleryItems,
  tags: [GalleryTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const gallery = yield* GalleryStore
      return () => gallery.list
    })
  )
}
