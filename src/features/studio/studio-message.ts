import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { BoardChange, ColoringMode, Finish, Ink } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { Preferences } from "../../domain/preferences.ts"

export const StudioMessage = UiSchema.TaggedEnum({
  ClickedBack: {},
  PickedMode: { mode: ColoringMode },
  PickedCrayon: { ink: Ink },
  PickedCustomColor: { color: Schema.String },
  PickedFinish: { finish: Finish },
  PickedBrushSize: { px: Schema.Number },
  PickedSticker: { sticker: Schema.String },
  PickedStickerSize: { px: Schema.Number },
  ToggledSound: { pressed: Schema.Boolean },
  ToggledMenu: {},
  ToggledMagic: {},
  ToggledMix: {},
  PickedPenErase: { erase: Schema.Boolean },
  AddedDrop: { pigment: Schema.Literals(["red", "yellow", "blue", "white", "black"]) },
  ClickedEmptyMix: {},
  ClickedUseMix: {},
  ToggledInspire: {},
  ToggledInspireSize: {},
  RevealedFinished: {},
  ClickedUndo: {},
  ClickedStartOver: {},
  ClickedConfirmStartOver: {},
  RequestedCloseStartOver: {},
  CompletedAttachBoard: {},
  FailedAttachBoard: {},
  ChangedBoard: { change: BoardChange },
  RequestedSave: {},
  ClickedDone: {},
  SucceededFinishPicture: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishPicture: {},
  RequestedCloseFinished: {},
  ClickedSavePicture: {},
  ClickedPrintPicture: {},
  SucceededSavePicture: {},
  FailedSavePicture: { reason: SaveFailureReason },
  ClickedColorAgain: {},
  ClickedKeepColoring: {},
  ClickedMorePictures: {}
})
export type StudioMessage = typeof StudioMessage.Type

export const StudioEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences },
  RequestedClose: {}
})
export type StudioEvents = typeof StudioEvents.Type
