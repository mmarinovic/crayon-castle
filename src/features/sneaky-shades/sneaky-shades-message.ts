import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { RoundKinds } from "../../engine/sneaky-shades.ts"
import { indexedDragIds } from "../../board/gestures/drag-ids.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

export const Trick = Schema.Literals(["mix", ...RoundKinds])
export type Trick = typeof Trick.Type

const Guess = Schema.Literals(["same", "different"])
type Guess = typeof Guess.Type

const Screen = Schema.Literals(["pick", "play", "done"])
type Screen = typeof Screen.Type

const OutcomeSchema = Schema.Literals(["success", "struggle", "neutral"])

export const SneakyShadesModel = Schema.Struct({
  screen: Screen,
  trick: Trick,
  ...LevelSessionFields,
  ageOpen: Schema.Boolean,
  roundLevel: Schema.Number,
  seed: Schema.Number,
  round: Schema.Number,
  outcomes: Schema.Array(OutcomeSchema),
  solved: Schema.Boolean,
  outcome: Schema.NullOr(OutcomeSchema),
  misses: Schema.Array(Schema.Number),
  tries: Schema.Number,
  hint: Schema.Boolean,
  dial: Schema.Number,
  guess: Schema.NullOr(Guess),
  joined: Schema.Boolean,
  lampPick: Schema.NullOr(Schema.Number),
  frames: Schema.Array(Schema.String),
  side: Schema.Number,
  touched: Schema.Boolean,
  seen: Schema.Array(Schema.String)
})
export type SneakyShadesModel = typeof SneakyShadesModel.Type

export const SneakyShadesMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ...AgeMenuMessages,
  PickedTrick: { trick: Trick },
  ClickedAllTricks: {},
  TappedTile: { index: Schema.Number },
  MovedDial: { value: Schema.Number },
  ReleasedDial: { value: Schema.Number },
  PickedGuess: { guess: Guess },
  DroppedTwin: { item: Schema.String, target: Schema.NullOr(Schema.String) },
  ClickedJoin: {},
  PickedLamp: { index: Schema.Number },
  PickedFrameSide: { side: Schema.Number },
  PickedFrameColor: { color: Schema.String },
  ClickedHint: {},
  ClickedNext: {},
  ClickedSkip: {},
  CompletedWaitBeforeNext: { round: Schema.Number },
  ClickedPlayAgain: {}
})
export type SneakyShadesMessage = typeof SneakyShadesMessage.Type

export const TwinDragIds = indexedDragIds("twin")
