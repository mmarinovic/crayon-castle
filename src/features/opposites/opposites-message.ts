import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { OppositeKinds } from "../../constants/opposites.ts"

export const Game = "opposites" as const

const OppositeKindSchema = Schema.Literals(OppositeKinds)

export const OppositesMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedPicture: { index: Schema.Number },
  ClickedListen: {},
  CompletedWaitBeforeAsk: { seed: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type OppositesMessage = typeof OppositesMessage.Type

export const OppositesEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const OppositesModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  shown: Schema.NullOr(Schema.Number),
  recent: Schema.Array(OppositeKindSchema),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type OppositesModel = typeof OppositesModel.Type
