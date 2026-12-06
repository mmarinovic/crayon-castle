import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { BubbleWands } from "../../engine/bubble-print.ts"

export const Game = "bubble-print" as const

export const Wand = Schema.Literals(BubbleWands)

export const BubblePrintMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  PickedWand: { wand: Wand },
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
export type BubblePrintMessage = typeof BubblePrintMessage.Type

export const BubblePrintModel = Schema.Struct({
  wand: Wand,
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
export type BubblePrintModel = typeof BubblePrintModel.Type
