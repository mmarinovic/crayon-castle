import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { FlavorIds } from "../../constants/cake-bakery.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "cake-bakery" as const
export const config = AppConfig.cakeBakery

export const CakeBakeryMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedFlavor: { flavor: Schema.Literals(FlavorIds) },
  AddedCandle: {},
  RemovedCandle: {},
  ClickedServe: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type CakeBakeryMessage = typeof CakeBakeryMessage.Type

export const CakeBakeryEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const CakeBakeryModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  built: Schema.Number,
  candles: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type CakeBakeryModel = typeof CakeBakeryModel.Type

export const freshRound = {
  built: 0,
  candles: 0,
  mistakes: 0,
  oops: 0,
  missed: null,
  solved: false,
  dealt: null
} as const

export const strings = (text: Text) => text.strings.games[Game]
