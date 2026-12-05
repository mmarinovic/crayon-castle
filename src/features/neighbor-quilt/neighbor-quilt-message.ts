import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const NeighborQuiltMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  LoadedProgress: {},
  PickedSpool: { spool: Schema.Number },
  PickedPatch: { patch: Schema.Number },
  ClickedHint: {},
  ClickedFresh: {},
  ClickedClear: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedDone: {},
  ...PickedAgeMessage,
  ToggledSound: { sound: Schema.Boolean }
})
export type NeighborQuiltMessage = typeof NeighborQuiltMessage.Type

export const NeighborQuiltEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

const QuiltHintSchema = Schema.Struct({ patch: Schema.Number, color: Schema.Number })

export const SewnQuilt = Schema.Struct({
  level: Schema.Number,
  seed: Schema.Number,
  colors: Schema.Array(Schema.NullOr(Schema.Number))
})
export type SewnQuilt = typeof SewnQuilt.Type

export const NeighborQuiltModel = Schema.Struct({
  ...LevelSessionFields,
  nextLevel: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  roundIndex: Schema.Number,
  colors: Schema.Array(Schema.NullOr(Schema.Number)),
  spool: Schema.Number,
  mistakes: Schema.Number,
  hint: Schema.NullOr(QuiltHintSchema),
  sewn: Schema.Boolean,
  finished: Schema.Boolean,
  album: Schema.Array(SewnQuilt),
  wiggled: Schema.NullOr(Schema.Number),
  wiggles: Schema.Number,
  stitched: Schema.NullOr(Schema.Number),
  stitches: Schema.Number
})
export type NeighborQuiltModel = typeof NeighborQuiltModel.Type
