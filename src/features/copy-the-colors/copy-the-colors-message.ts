import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

export const CopyTheColorsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  TappedArea: { area: Schema.String },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type CopyTheColorsMessage = typeof CopyTheColorsMessage.Type

export const CopyTheColorsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const CopyTheColorsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  picked: Schema.NullOr(Schema.String),
  painted: Schema.Array(Schema.String),
  needCrayon: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  solvedLevel: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type CopyTheColorsModel = typeof CopyTheColorsModel.Type
