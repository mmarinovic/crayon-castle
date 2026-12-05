import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const Mode = Schema.Literals(["duo", "knight"])
export type Mode = typeof Mode.Type
const Phase = Schema.Literals(["pick", "playing", "done"])
const Stage = Schema.Literals(["spin", "spinning", "hop", "auto", "landing"])
export const WaitKind = Schema.Literals(["think", "spun", "hop", "land", "hint"])
export type WaitKind = typeof WaitKind.Type
const Change = Schema.Literals(["up", "down", "same"])

const DropsSchema = Schema.Struct({
  red: Schema.Number,
  yellow: Schema.Number,
  blue: Schema.Number,
  white: Schema.Number,
  black: Schema.Number
})

export const RainbowRoadMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...PickedAgeMessage,
  PickedMode: { mode: Mode },
  ClickedSpinner: {},
  ClickedSquare: { square: Schema.Number },
  ClickedSpeak: {},
  ClickedPlayAgain: {},
  ClickedNewPlayers: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedRoadWait: { kind: WaitKind, step: Schema.Number }
})
export type RainbowRoadMessage = typeof RainbowRoadMessage.Type

export const RainbowRoadModel = Schema.Struct({
  phase: Phase,
  mode: Mode,
  ...LevelSessionFields,
  roundLevel: Schema.NullOr(Schema.Number),
  change: Change,
  positions: Schema.Array(Schema.Number),
  tokens: Schema.Array(DropsSchema),
  paint: Schema.Array(Schema.NullOr(Schema.String)),
  turn: Schema.Number,
  stage: Stage,
  roll: Schema.Array(Schema.Number),
  rolls: Schema.Number,
  target: Schema.Number,
  angle: Schema.Number,
  step: Schema.Number,
  mistakes: Schema.Number,
  missed: Schema.NullOr(Schema.Number),
  missKey: Schema.Number,
  glow: Schema.Boolean,
  hops: Schema.Number,
  winner: Schema.Number,
  away: Schema.Number,
  seed: Schema.Number
})
export type RainbowRoadModel = typeof RainbowRoadModel.Type
