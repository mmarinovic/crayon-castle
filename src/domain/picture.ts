import { Schema } from "effect"
import { CategoryIds } from "../generated/catalog.ts"
import { PictureId } from "./ids.ts"

export const ThemeId = Schema.Literals([...CategoryIds, "custom"])
export type ThemeId = typeof ThemeId.Type

const Level = Schema.Literals(["simple", "detailed"])
type Level = typeof Level.Type

export const Picture = Schema.Struct({
  id: PictureId,
  name: Schema.String,
  theme: ThemeId,
  level: Level,
  tags: Schema.Array(Schema.String),
  art: Schema.String,
  version: Schema.String,
  example: Schema.NullOr(Schema.String),
  exampleThumb: Schema.NullOr(Schema.String),
  guide: Schema.NullOr(Schema.String),
  finish: Schema.NullOr(Schema.String),
  translations: Schema.Record(
    Schema.String,
    Schema.Struct({
      name: Schema.optionalKey(Schema.String),
      tags: Schema.optionalKey(Schema.Array(Schema.String)),
      finish: Schema.optionalKey(Schema.String)
    })
  )
})
export type Picture = typeof Picture.Type
