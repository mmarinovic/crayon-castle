import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { ColorWordIds } from "../../constants/color-names.ts"

export const Game = "color-words" as const

const ColorWordSchema = Schema.Literals(ColorWordIds)

export const ColorWordsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedSecondLanguage: { second: Schema.Boolean },
  TappedColor: { color: ColorWordSchema },
  ClickedListen: {},
  CompletedWaitBeforeAsk: { seed: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type ColorWordsMessage = typeof ColorWordsMessage.Type

export const ColorWordsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const ColorWordsModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  shown: Schema.NullOr(Schema.Number),
  recent: Schema.Array(ColorWordSchema),
  second: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(ColorWordSchema),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type ColorWordsModel = typeof ColorWordsModel.Type
