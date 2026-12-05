import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PictureId } from "../../domain/ids.ts"

export const WrongTap = Schema.Struct({ area: Schema.Number, tries: Schema.Number })
export type WrongTap = typeof WrongTap.Type

export const ColorByNumberMessage = UiSchema.TaggedEnum({
  PickedPicture: { pictureId: PictureId },
  ClickedMorePictures: {},
  ClickedNextPicture: {},
  PickedCrayon: { number: Schema.Number },
  CompletedLoadAreas: { palette: Schema.Array(Schema.String), numbers: Schema.Array(Schema.NullOr(Schema.Number)) },
  FailedLoadAreas: {},
  TappedArea: { area: Schema.Number },
  CompletedComposePicture: { image: Schema.String },
  SucceededSaveToGallery: { droppedOldest: Schema.Boolean },
  FailedSaveToGallery: {}
})
export type ColorByNumberMessage = typeof ColorByNumberMessage.Type
