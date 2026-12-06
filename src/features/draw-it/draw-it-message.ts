import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"

export const DrawItMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedCrayon: { ink: HexColor },
  PickedBrushSize: { px: Schema.Number },
  ChangedPad: { undoable: Schema.Number, strokes: Schema.Number },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishPadDrawing: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishPadDrawing: {},
  ClickedSaveDrawing: {},
  SucceededSavePadDrawing: {},
  FailedSavePadDrawing: { reason: SaveFailureReason },
  ClickedPrintDrawing: {},
  ClickedNext: {},
  ClickedKeepDrawing: {},
  ClickedAgain: {}
})
export type DrawItMessage = typeof DrawItMessage.Type

export const DrawItEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})
export type DrawItEvents = typeof DrawItEvents.Type

export const DrawItModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  previous: Schema.NullOr(Schema.String),
  round: Schema.Number,
  counted: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean,
  ink: HexColor,
  brushSize: Schema.Number,
  undoable: Schema.Number,
  strokes: Schema.Number,
  startOverOpen: Schema.Boolean,
  drawer: PadDrawer,
  image: Schema.NullOr(Schema.String),
  framed: Schema.Boolean,
  notice: Schema.NullOr(Schema.String)
})
export type DrawItModel = typeof DrawItModel.Type
