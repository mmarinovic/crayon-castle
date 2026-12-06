import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { indexedDragIds } from "../../board/gestures/drag-ids.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

export const BandDropIds = indexedDragIds("band")

export const PaintDragIds = indexedDragIds("paint")

export const SunsetSkyMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedPaint: { color: Schema.String },
  TappedBand: { band: Schema.Number },
  DroppedPaint: { item: Schema.String, target: Schema.NullOr(Schema.String) },
  SucceededFinishSunset: { droppedOldest: Schema.Boolean },
  FailedFinishSunset: {},
  CompletedWaitForReveal: { seed: Schema.Number },
  ClickedNewSky: {}
})
export type SunsetSkyMessage = typeof SunsetSkyMessage.Type

export const SunsetSkyEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const SunsetSkyModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  fills: Schema.Array(Schema.NullOr(Schema.String)),
  picked: Schema.NullOr(Schema.String),
  needPaint: Schema.Boolean,
  painted: Schema.NullOr(Schema.Struct({ band: Schema.Number, count: Schema.Number })),
  strokes: Schema.Number,
  finished: Schema.Boolean,
  solvedLevel: Schema.NullOr(Schema.Number),
  cardOpen: Schema.Boolean,
  notice: Schema.NullOr(Schema.String),
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type SunsetSkyModel = typeof SunsetSkyModel.Type
