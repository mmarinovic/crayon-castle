import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { LetterColorIds } from "../../constants/color-names.ts"

export const Game = "letter-paint" as const

const LetterColorSchema = Schema.Literals(LetterColorIds)

export const LetterPaintMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  TappedCrayon: { color: LetterColorSchema },
  ClickedListen: {},
  CompletedWaitBeforeAsk: { seed: Schema.Number },
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type LetterPaintMessage = typeof LetterPaintMessage.Type

export const LetterPaintEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const PaintedLetter = Schema.Struct({ letter: Schema.String, color: LetterColorSchema })
export type PaintedLetter = typeof PaintedLetter.Type

export const LetterPaintModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  shown: Schema.NullOr(Schema.Number),
  painted: Schema.Array(PaintedLetter),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(LetterColorSchema),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type LetterPaintModel = typeof LetterPaintModel.Type
