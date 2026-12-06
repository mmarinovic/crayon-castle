import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "snowman-stack" as const
export const config = AppConfig.snowmanStack

export const SnowmanStackMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedBall: { ball: Schema.Number },
  PickedScarf: { color: Schema.String },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type SnowmanStackMessage = typeof SnowmanStackMessage.Type

export const SnowmanStackEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const SnowmanStackModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  stacked: Schema.Array(Schema.Number),
  scarf: Schema.NullOr(Schema.String),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type SnowmanStackModel = typeof SnowmanStackModel.Type

export const freshRound = {
  stacked: [],
  scarf: null,
  mistakes: 0,
  oops: 0,
  missed: null,
  solved: false,
  dealt: null
} as const

export const strings = (text: Text) => text.strings.games[Game]
