import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { Preferences } from "../../domain/preferences.ts"

const Phase = Schema.Literals(["ready", "playing", "done"])
const Mode = Schema.Literals(["find", "hide"])
const HideStep = Schema.Literals(["hide", "mark", "pass", "seek", "found"])
const Role = Schema.Literals(["child", "grownUp"])
const Change = Schema.Literals(["up", "down", "same"])

export const TreasureMapMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ClickedHideMode: {},
  ...PickedAgeMessage,
  ClickedCell: { cell: Schema.Number },
  ClickedMapCell: { cell: Schema.Number },
  ClickedReady: {},
  ClickedSwap: {},
  ClickedHint: {},
  ClickedSpeak: {},
  ClickedNewMap: {},
  ClickedNext: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedRoundWait: { round: Schema.Number }
})
export type TreasureMapMessage = typeof TreasureMapMessage.Type

export const TreasureMapEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

export const TreasureMapModel = Schema.Struct({
  phase: Phase,
  mode: Mode,
  step: HideStep,
  hider: Role,
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  played: Schema.Number,
  picks: Schema.Array(Schema.Number),
  walked: Schema.Number,
  mistakes: Schema.Number,
  hints: Schema.Number,
  solved: Schema.Boolean,
  change: Change,
  hidden: Schema.NullOr(Schema.Number),
  marked: Schema.NullOr(Schema.Number),
  said: Schema.String
})
export type TreasureMapModel = typeof TreasureMapModel.Type
