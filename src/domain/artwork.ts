import { Query } from "@effect/ui"
import { Schema } from "effect"

export const Artwork = Schema.Struct({
  paint: Schema.NullOr(Schema.String),
  ink: Schema.NullOr(Schema.String),
  stickers: Schema.NullOr(Schema.String)
})
export type Artwork = typeof Artwork.Type

export const EmptyArtwork: Artwork = { paint: null, ink: null, stickers: null }

export const isBlankArtwork = (artwork: Artwork): boolean =>
  artwork.paint === null && artwork.ink === null && artwork.stickers === null

export const StartedArtwork = Schema.Record(Schema.String, Artwork)
export type StartedArtwork = typeof StartedArtwork.Type

export const ArtworkTag = Query.Tag("artwork")
