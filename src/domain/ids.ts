import { Schema } from "effect"

export const PictureId = Schema.String.pipe(Schema.brand("PictureId"))
export type PictureId = typeof PictureId.Type

export const CustomPictureId = PictureId.pipe(Schema.brand("CustomPictureId"))
export type CustomPictureId = typeof CustomPictureId.Type

export const GalleryItemId = Schema.String.pipe(Schema.brand("GalleryItemId"))
export type GalleryItemId = typeof GalleryItemId.Type

export const StickerId = Schema.String.pipe(Schema.brand("StickerId"))
export type StickerId = typeof StickerId.Type

export const PageKey = Schema.String.pipe(Schema.brand("PageKey"))
export type PageKey = typeof PageKey.Type
