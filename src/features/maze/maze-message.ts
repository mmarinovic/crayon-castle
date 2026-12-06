import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

const Point = Schema.Struct({ x: Schema.Number, y: Schema.Number })

export const MazeMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type MazeMessage = typeof MazeMessage.Type

export const MazeEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})
export type MazeEvents = typeof MazeEvents.Type

export const MazeModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  trail: Schema.Array(Schema.Number),
  pressing: Schema.Boolean,
  last: Schema.NullOr(Point),
  mistakes: Schema.Number,
  knocks: Schema.Number,
  knocked: Schema.Boolean,
  pressBumped: Schema.Boolean,
  oops: Schema.Number,
  missed: Schema.Boolean,
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type MazeModel = typeof MazeModel.Type
