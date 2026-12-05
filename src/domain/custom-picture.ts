import { Query } from "@effect/ui"
import { Schema, SchemaTransformation } from "effect"
import { toSvgDataUrl } from "../catalog/svg-document.ts"
import { CustomPictureId } from "./ids.ts"
import type { Picture } from "./picture.ts"

const StoredCustomPicture = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  svg: Schema.optionalKey(Schema.String),
  image: Schema.optionalKey(Schema.String),
  createdAt: Schema.Number
})

const CustomPictureKinds = Schema.TaggedUnion({
  SvgPicture: { id: CustomPictureId, name: Schema.String, svg: Schema.String, createdAt: Schema.Number },
  ImagePicture: { id: CustomPictureId, name: Schema.String, image: Schema.String, createdAt: Schema.Number }
})

export const CustomPicture = StoredCustomPicture.pipe(
  Schema.decodeTo(
    CustomPictureKinds,
    SchemaTransformation.transform({
      decode: ({ id, name, svg, image, createdAt }): typeof CustomPictureKinds.Encoded =>
        svg === undefined
          ? { _tag: "ImagePicture" as const, id, name, image: image ?? "", createdAt }
          : { _tag: "SvgPicture" as const, id, name, svg, createdAt },
      encode: (picture): typeof StoredCustomPicture.Type =>
        picture._tag === "SvgPicture"
          ? { id: picture.id, name: picture.name, svg: picture.svg, createdAt: picture.createdAt }
          : { id: picture.id, name: picture.name, image: picture.image, createdAt: picture.createdAt }
    })
  )
)
export type CustomPicture = typeof CustomPicture.Type

export const CustomPictures = Schema.Array(CustomPicture)

export const CustomPicturesTag = Query.Tag("custom-pictures")

const customArt = (custom: CustomPicture): string =>
  custom._tag === "SvgPicture"
    ? custom.svg
    : `<image href="${custom.image}" x="0" y="0" width="400" height="400" preserveAspectRatio="none"/>`

export const toPicture = (custom: CustomPicture): Picture => ({
  id: custom.id,
  name: custom.name,
  theme: "custom",
  level: "simple",
  tags: [],
  art: toSvgDataUrl(customArt(custom), 400),
  version: String(custom.createdAt),
  example: null,
  exampleThumb: null,
  guide: null,
  finish: null,
  translations: {}
})
