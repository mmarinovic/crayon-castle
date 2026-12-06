import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { StampShapes } from "../../engine/stamp-prints.ts"

export const Game = "stamp-prints" as const

export const Shape = Schema.Literals(StampShapes)

export const StampPrintsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedShape: { shape: Shape },
  PickedCrayon: { ink: HexColor },
  ClickedDip: {},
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
export type StampPrintsMessage = typeof StampPrintsMessage.Type

export const StampPrintsModel = Schema.Struct({
  shape: Shape,
  ink: HexColor,
  seed: Schema.Number,
  dips: Schema.Number,
  dippedAt: Schema.Number,
  undoable: Schema.Number,
  strokes: Schema.Number,
  startOverOpen: Schema.Boolean,
  finishedOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String),
  drawer: PadDrawer
})
export type StampPrintsModel = typeof StampPrintsModel.Type
