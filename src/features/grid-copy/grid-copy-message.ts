import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

const Lattice = Schema.Struct({ x: Schema.Number, y: Schema.Number })

export const GridCopyMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type GridCopyMessage = typeof GridCopyMessage.Type

export const GridCopyEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})
export type GridCopyEvents = typeof GridCopyEvents.Type

export const GridCopyModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  previous: Schema.NullOr(Schema.String),
  round: Schema.Number,
  anchor: Schema.NullOr(Lattice),
  drawn: Schema.Array(Schema.String),
  wrong: Schema.NullOr(Schema.String),
  mistakes: Schema.Number,
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type GridCopyModel = typeof GridCopyModel.Type
