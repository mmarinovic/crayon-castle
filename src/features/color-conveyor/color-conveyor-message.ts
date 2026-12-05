import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

const Result = Schema.Literals(["none", "solved", "oops"])

export const ColorConveyorMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedPiece: { piece: Schema.String },
  ClickedSlot: { slot: Schema.String },
  ClickedLever: {},
  CompletedWaitForStep: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedHint: {},
  ClickedClear: {},
  ClickedAgain: {}
})
export type ColorConveyorMessage = typeof ColorConveyorMessage.Type

export const ColorConveyorModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  placement: Schema.Record(Schema.String, Schema.String),
  selected: Schema.NullOr(Schema.String),
  running: Schema.Boolean,
  frame: Schema.Number,
  result: Result,
  mistakes: Schema.Number,
  fails: Schema.Number,
  hint: Schema.NullOr(Schema.Struct({ slot: Schema.String, piece: Schema.NullOr(Schema.String) })),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean,
  fresh: Schema.NullOr(Schema.String)
})
export type ColorConveyorModel = typeof ColorConveyorModel.Type
