import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"

export const TracePoint = Schema.Struct({ x: Schema.Number, y: Schema.Number })
export type TracePoint = typeof TracePoint.Type

export const TraceLettersMessage = UiSchema.TaggedEnum({
  PickedGlyph: { glyph: Schema.String },
  ClickedAllLetters: {},
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  ClickedNext: {},
  ClickedAgain: {},
  ToggledSound: { sound: Schema.Boolean }
})
export type TraceLettersMessage = typeof TraceLettersMessage.Type

export const TraceLettersEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})
export type TraceLettersEvents = typeof TraceLettersEvents.Type
