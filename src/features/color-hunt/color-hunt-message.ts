import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import type { HuntColor, HuntLevel } from "../../constants/color-hunt.ts"
import type { HuntDeal } from "../../engine/color-hunt.ts"
import { LevelSessionFields } from "../../components/game-kit/level-session.ts"
import type { PlacedThing } from "./components/hunt-board.ts"

export const ColorHuntMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedLittleHunter: {},
  PickedBigHunter: {},
  PickedLevel: { index: Schema.Number },
  ClickedThing: { index: Schema.Number },
  ClickedHint: {},
  ClickedNewColors: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedAllLevels: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedWaitBeforeNextColor: { round: Schema.Number }
})
export type ColorHuntMessage = typeof ColorHuntMessage.Type

export const ColorHuntModel = Schema.Struct({
  toddler: Schema.Boolean,
  index: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  round: Schema.Number,
  found: Schema.Array(Schema.Number),
  between: Schema.Boolean,
  hint: Schema.NullOr(Schema.Number),
  misses: Schema.Number,
  wrong: Schema.NullOr(Schema.Number),
  wiggles: Schema.Number,
  spoken: Schema.Number,
  solved: Schema.Array(Schema.String),
  slips: Schema.Number,
  ...LevelSessionFields,
  upcoming: Schema.NullOr(Schema.Number)
})
export type ColorHuntModel = typeof ColorHuntModel.Type

export interface HuntRound {
  readonly level: HuntLevel
  readonly things: (wide: boolean) => ReadonlyArray<PlacedThing>
  readonly deal: HuntDeal<HuntColor>
}
