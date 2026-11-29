import { Query } from "@effect/ui"
import { Schema } from "effect"
import { toSvgDataUrl } from "../catalog/svg-document.ts"
import type { Picture } from "./picture.ts"

export const CustomPicture = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  svg: Schema.optionalKey(Schema.String),
  image: Schema.optionalKey(Schema.String),
  createdAt: Schema.Number
})
export type CustomPicture = typeof CustomPicture.Type

export const CustomPictures = Schema.Array(CustomPicture)

export const CustomPicturesTag = Query.Tag("custom-pictures")

export const toPicture = (custom: CustomPicture): Picture => ({
  id: custom.id,
  name: custom.name,
  theme: "custom",
  level: "simple",
  tags: [],
  art: toSvgDataUrl(
    custom.svg ??
      `<image href="${custom.image ?? ""}" x="0" y="0" width="400" height="400" preserveAspectRatio="none"/>`,
    400
  ),
  version: String(custom.createdAt),
  example: null,
  guide: null,
  finish: null,
  translations: {}
})
