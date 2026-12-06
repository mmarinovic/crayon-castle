import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

const Point = Schema.Struct({ x: Schema.Number, y: Schema.Number })

export const FinishThePictureMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  ClickedUndo: {},
  ClickedStartOver: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type FinishThePictureMessage = typeof FinishThePictureMessage.Type

export const FinishThePictureEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})
export type FinishThePictureEvents = typeof FinishThePictureEvents.Type

export const FinishThePictureModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  recent: Schema.Array(Schema.String),
  round: Schema.Number,
  strokes: Schema.Array(Schema.Array(Point)),
  covered: Schema.Array(Schema.Boolean),
  pressing: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.Boolean,
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type FinishThePictureModel = typeof FinishThePictureModel.Type
