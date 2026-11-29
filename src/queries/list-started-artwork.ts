import { Query } from "@effect/ui"
import { AppConfig } from "../config.ts"
import { Effect } from "effect"
import { ArtworkTag, StartedArtwork } from "../domain/artwork.ts"
import { Pictures } from "../catalog/pictures.ts"
import { ArtworkStore } from "../services/artwork-store.ts"

export class ListStartedArtwork extends Query.Service<ListStartedArtwork>()("artwork/ListStartedArtwork", {
  staleTime: AppConfig.queryStaleTime,
  success: StartedArtwork,
  tags: [ArtworkTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* ArtworkStore
      return () => store.started(Pictures.map((picture) => picture.id))
    })
  )
}
