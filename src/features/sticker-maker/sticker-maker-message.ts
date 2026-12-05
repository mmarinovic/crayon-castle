import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Ink } from "../../domain/coloring.ts"
import { Preferences } from "../../domain/preferences.ts"
import { StickerId } from "../../domain/ids.ts"

export const PadTool = Schema.Literals(["draw", "parts"])
export type PadTool = typeof PadTool.Type

export const MakerView = Schema.Literals(["make", "mine"])
export type MakerView = typeof MakerView.Type

export const PadSettingsSchema = Schema.Struct({
  tool: PadTool,
  ink: Ink,
  brushSize: Schema.Number,
  part: Schema.String
})

export const PadPlacement = Schema.Literals(["stroke", "part", "reset"])

export const StickerMakerMessage = UiSchema.TaggedEnum({
  PickedView: { view: MakerView },
  PickedTool: { tool: PadTool },
  PickedInk: { ink: Ink },
  PickedBrushSize: { px: Schema.Number },
  PickedPart: { part: Schema.String },
  ClickedUndo: {},
  ClickedClear: {},
  ClickedMake: {},
  FailedAttachPad: {},
  ChangedPad: { blank: Schema.Boolean, canUndo: Schema.Boolean, placed: PadPlacement },
  SucceededMakeSticker: { id: StickerId, image: Schema.String, droppedOldest: Schema.Boolean },
  FailedMakeSticker: { reason: Schema.Literals(["empty", "full"]) },
  ClickedMakeAnother: {},
  ClickedDelete: { id: StickerId },
  ClickedPrintSheet: {}
})
export type StickerMakerMessage = typeof StickerMakerMessage.Type

export const StickerMakerEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})
export type StickerMakerEvents = typeof StickerMakerEvents.Type
