import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { SplatterBrushes } from "../../engine/splatter.ts"

export const Game = "splatter" as const

export const Brush = Schema.Literals(SplatterBrushes)

export const SplatterMessage = UiSchema.TaggedEnum({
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
export type SplatterMessage = typeof SplatterMessage.Type

export const SplatterModel = Schema.Struct({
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
export type SplatterModel = typeof SplatterModel.Type
