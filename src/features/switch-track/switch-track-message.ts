import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

const Phase = Schema.Literals(["ready", "playing", "done"])
const CarStateSchema = Schema.Literals(["spawn", "arriving", "waiting", "riding", "bumping", "flipping"])
export const WaitStep = Schema.Literals(["flip", "spawn", "arrive", "ride", "bump", "quick", "slow"])
export type WaitStep = typeof WaitStep.Type
const Change = Schema.Literals(["up", "down", "same"])

export const SwitchTrackMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ...PickedAgeMessage,
  ClickedTunnel: { tunnel: Schema.Number },
  ClickedHint: {},
  ClickedNewTrain: {},
  ClickedNext: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedTrackWait: { step: WaitStep, train: Schema.Number, car: Schema.Number }
})
export type SwitchTrackMessage = typeof SwitchTrackMessage.Type

export const SwitchTrackModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  roundLevel: Schema.Number,
  pace: Schema.Number,
  seed: Schema.Number,
  train: Schema.Number,
  car: Schema.Number,
  carState: CarStateSchema,
  chosen: Schema.NullOr(Schema.Number),
  mistakes: Schema.Number,
  carMistakes: Schema.Number,
  quick: Schema.Number,
  quickOpen: Schema.Boolean,
  slow: Schema.Boolean,
  hinted: Schema.Boolean,
  change: Change,
  puff: Schema.NullOr(Schema.Number)
})
export type SwitchTrackModel = typeof SwitchTrackModel.Type
