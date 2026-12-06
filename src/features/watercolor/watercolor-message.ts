import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { WatercolorBrushes } from "../../engine/watercolor.ts"

export const Game = "watercolor" as const

export const Brush = Schema.Literals(WatercolorBrushes)

export const WatercolorMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedBrush: { brush: Brush },
  PickedCrayon: { ink: HexColor },
  ChangedToy: { undoable: Schema.Number, strokes: Schema.Number, ready: Schema.Boolean },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishToyArt: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishToyArt: {},
  ClickedSaveArt: {},
  SucceededSaveToyArt: {},
  FailedSaveToyArt: { reason: SaveFailureReason },
  ClickedPrintArt: {},
  ClickedNewPaper: {},
  ClickedKeepPainting: {}
})
export type WatercolorMessage = typeof WatercolorMessage.Type

export const WatercolorModel = Schema.Struct({
  brush: Brush,
  ink: HexColor,
  seed: Schema.Number,
  undoable: Schema.Number,
  strokes: Schema.Number,
  startOverOpen: Schema.Boolean,
  finishedOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String),
  drawer: PadDrawer
})
export type WatercolorModel = typeof WatercolorModel.Type
