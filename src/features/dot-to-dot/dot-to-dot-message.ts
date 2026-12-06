import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { DotPuzzleIds } from "../../constants/dot-to-dot.ts"
import { Preferences } from "../../domain/preferences.ts"

export const DotPuzzleId = Schema.Literals(DotPuzzleIds)

export const DotLabelStyle = Schema.Literals(["numbers", "letters"])
export type DotLabelStyle = typeof DotLabelStyle.Type

export const BoardPoint = Schema.Struct({ x: Schema.Number, y: Schema.Number })
export type BoardPoint = typeof BoardPoint.Type

export const DotToDotMessage = UiSchema.TaggedEnum({
  PickedPuzzle: { id: DotPuzzleId },
  ClickedAllPuzzles: {},
  ToggledEasy: { easy: Schema.Boolean },
  PickedLabels: { labels: DotLabelStyle },
  PressedBoard: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedBoard: {},
  ClickedNext: {},
  ClickedAgain: {},
  CompletedWaitBeforeHint: { connected: Schema.Number },
  ToggledSound: { sound: Schema.Boolean }
})
export type DotToDotMessage = typeof DotToDotMessage.Type

export const DotToDotEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})
export type DotToDotEvents = typeof DotToDotEvents.Type
