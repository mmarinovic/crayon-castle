import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PictureId } from "../../domain/ids.ts"

export const MysteryPictureMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  CompletedLoadPieces: { pieces: Schema.Number },
  FailedLoadPieces: {},
  TappedPiece: { piece: Schema.Number },
  PickedChoice: { pictureId: PictureId },
  ClickedNextMystery: {}
})
export type MysteryPictureMessage = typeof MysteryPictureMessage.Type
