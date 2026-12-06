import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "flowerbed" as const
export const config = AppConfig.flowerbed

export const FlowerbedMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedFlower: { choice: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type FlowerbedMessage = typeof FlowerbedMessage.Type

export const FlowerbedEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const FlowerbedModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  planted: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  missKind: Schema.NullOr(Schema.Literals(["color", "height"])),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type FlowerbedModel = typeof FlowerbedModel.Type

export const freshRound = {
  planted: 0,
  mistakes: 0,
  oops: 0,
  missed: null,
  missKind: null,
  solved: false,
  dealt: null
} as const

export const strings = (text: Text) => text.strings.games[Game]
