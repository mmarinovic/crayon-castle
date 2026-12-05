import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PrimaryIds, WheelColorIds, WheelLevels, WheelNotices } from "../../engine/color-wheel.ts"

const Level = Schema.Literals(WheelLevels)
const ColorId = Schema.Literals(WheelColorIds)
const Primary = Schema.Literals(PrimaryIds)
const Notice = Schema.Literals(WheelNotices)

export const ColorWheelMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedLevel: { level: Level },
  ClickedAllLevels: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedHint: {},
  ClickedEmptyBowl: {},
  ClickedSpin: {},
  PickedPaint: { item: ColorId },
  TappedSlot: { id: ColorId },
  TappedBowl: {},
  DroppedPaint: { item: Schema.String, target: Schema.NullOr(Schema.String) },
  CompletedWaitForFriends: {}
})
export type ColorWheelMessage = typeof ColorWheelMessage.Type

export const ColorWheelModel = Schema.Struct({
  level: Schema.NullOr(Level),
  placed: Schema.Array(ColorId),
  selected: Schema.NullOr(ColorId),
  bowl: Schema.Array(Primary),
  fresh: Schema.NullOr(ColorId),
  wrong: Schema.NullOr(ColorId),
  wiggles: Schema.Number,
  misses: Schema.Number,
  hint: Schema.Boolean,
  notice: Schema.NullOr(Notice),
  friendRound: Schema.Number,
  friendFound: Schema.Boolean,
  sparkles: Schema.Array(ColorId),
  sparkleKey: Schema.Number,
  spins: Schema.Number,
  seed: Schema.Number,
  won: Schema.Array(Level)
})
export type ColorWheelModel = typeof ColorWheelModel.Type
