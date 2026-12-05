import { Query } from "@effect/ui"
import { AppConfig } from "../config.ts"
import { Effect } from "effect"
import { ArtworkTag, StartedArtwork } from "../domain/artwork.ts"
import { Pictures } from "../catalog/pictures.ts"
import { ArtworkStore } from "../services/artwork-store.ts"
import { PictureCatalog } from "../services/picture-catalog.ts"

export class ListStartedArtwork extends Query.Service<ListStartedArtwork>()("artwork/ListStartedArtwork", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: StartedArtwork,
  tags: [ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* ArtworkStore
      const catalog = yield* PictureCatalog
      return () =>
        catalog.custom.pipe(
          Effect.flatMap((custom) => store.started([...custom, ...Pictures].map((picture) => picture.id)))
        )
    })
  )
}
