import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "robot-workshop" as const
export const config = AppConfig.robotWorkshop

export const RobotWorkshopMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedPart: { choice: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type RobotWorkshopMessage = typeof RobotWorkshopMessage.Type

export const RobotWorkshopEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const RobotWorkshopModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  placed: Schema.Number,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type RobotWorkshopModel = typeof RobotWorkshopModel.Type

export const freshRound = { placed: 0, mistakes: 0, oops: 0, missed: null, solved: false, dealt: null } as const

export const strings = (text: Text) => text.strings.games[Game]
