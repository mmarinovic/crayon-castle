import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const LoomWeaverMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  LoadedProgress: {},
  PickedThread: { color: Schema.String },
  PickedSlot: { slot: Schema.Number },
  ClickedListen: {},
  ClickedHint: {},
  ClickedFresh: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedDone: {},
  ...PickedAgeMessage,
  ToggledSound: { sound: Schema.Boolean }
})
export type LoomWeaverMessage = typeof LoomWeaverMessage.Type

export const LoomWeaverEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

export const LoomWeaverModel = Schema.Struct({
  ...LevelSessionFields,
  nextLevel: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  roundIndex: Schema.Number,
  placed: Schema.Array(Schema.NullOr(Schema.String)),
  active: Schema.NullOr(Schema.Number),
  mistakes: Schema.Number,
  hint: Schema.Boolean,
  woven: Schema.Boolean,
  finished: Schema.Boolean,
  tapestry: Schema.Array(Schema.Array(Schema.String)),
  plays: Schema.Number,
  lastPlaced: Schema.NullOr(Schema.Number),
  nope: Schema.NullOr(Schema.String),
  nopes: Schema.Number
})
export type LoomWeaverModel = typeof LoomWeaverModel.Type
