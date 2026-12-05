import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const InkPressMessage = UiSchema.TaggedEnum({
  PressedPlate: { index: Schema.Number, x: Schema.Number, y: Schema.Number },
  DraggedPlate: { x: Schema.Number, y: Schema.Number },
  ReleasedPlate: { x: Schema.Number, y: Schema.Number, moved: Schema.Boolean },
  PickedRackPlate: { index: Schema.Number },
  ClickedPrint: {},
  CompletedRoll: {},
  ClickedHint: {},
  ClickedRestart: {},
  ClickedNext: {},
  ClickedAgain: {},
  ...PickedAgeMessage,
  ToggledSound: { sound: Schema.Boolean }
})
export type InkPressMessage = typeof InkPressMessage.Type

export const InkPressEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})

const Phase = Schema.Literals(["play", "rolling", "printed"])
const PlayingSchema = Schema.Struct({ level: Schema.Number, round: Schema.Number })
export type Playing = typeof PlayingSchema.Type
const SlotSchema = Schema.Struct({ x: Schema.Number, y: Schema.Number, turn: Schema.Number, onBed: Schema.Boolean })
const DragSchema = Schema.Struct({ index: Schema.Number, x: Schema.Number, y: Schema.Number, moved: Schema.Boolean })

export const InkPressModel = Schema.Struct({
  ...LevelSessionFields,
  playing: Schema.NullOr(PlayingSchema),
  slots: Schema.NullOr(Schema.Array(SlotSchema)),
  drag: Schema.NullOr(DragSchema),
  moves: Schema.Number,
  hints: Schema.Number,
  tries: Schema.Number,
  hint: Schema.NullOr(Schema.Number),
  phase: Phase,
  found: Schema.Array(Schema.Number),
  fresh: Schema.NullOr(Schema.Number)
})
export type InkPressModel = typeof InkPressModel.Type
