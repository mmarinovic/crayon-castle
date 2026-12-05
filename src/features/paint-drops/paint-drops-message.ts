import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

const Phase = Schema.Literals(["ready", "playing", "done"])
export const Feedback = Schema.Literals(["none", "few", "many", "wrong", "good"])
export type Feedback = typeof Feedback.Type
export const WaitKind = Schema.Literals(["cover", "next"])
export type WaitKind = typeof WaitKind.Type
const Change = Schema.Literals(["up", "down", "same"])

export const PaintDropsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...PickedAgeMessage,
  ClickedPlay: {},
  ClickedPipette: {},
  ClickedTakeBack: {},
  ClickedCheck: {},
  ClickedChoice: { value: Schema.Number },
  ClickedPeek: {},
  ClickedSpeak: {},
  ClickedPlayAgain: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedDropsWait: { kind: WaitKind, step: Schema.Number }
})
export type PaintDropsMessage = typeof PaintDropsMessage.Type

export const PaintDropsModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  change: Change,
  roundIndex: Schema.Number,
  seed: Schema.Number,
  dropped: Schema.Number,
  mistakes: Schema.Number,
  feedback: Feedback,
  feedbackKey: Schema.Number,
  wrongPick: Schema.NullOr(Schema.Number),
  covered: Schema.Boolean,
  solved: Schema.Boolean,
  counted: Schema.Number,
  jars: Schema.Array(Schema.String),
  step: Schema.Number,
  away: Schema.Number
})
export type PaintDropsModel = typeof PaintDropsModel.Type
