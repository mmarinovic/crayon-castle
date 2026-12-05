import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const ColorMarketMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedItem: { index: Schema.Number },
  ClickedHint: {},
  ...PickedAgeMessage,
  ClickedAgain: {},
  ClickedTrophy: { color: Schema.String },
  ToggledSound: { sound: Schema.Boolean },
  CompletedWaitBeforeNextList: { round: Schema.Number }
})
export type ColorMarketMessage = typeof ColorMarketMessage.Type

export const ColorMarketModel = Schema.Struct({
  ...LevelSessionFields,
  roundLevel: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  round: Schema.Number,
  taken: Schema.Array(Schema.Number),
  misses: Schema.Number,
  hints: Schema.Number,
  hint: Schema.NullOr(Schema.Number),
  wrong: Schema.NullOr(Schema.Number),
  wiggles: Schema.Number,
  between: Schema.Boolean,
  finished: Schema.Boolean,
  lists: Schema.Array(Schema.Array(Schema.String)),
  heard: Schema.NullOr(Schema.String),
  climbed: Schema.Boolean
})
export type ColorMarketModel = typeof ColorMarketModel.Type
