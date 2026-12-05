import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { SaveFailureReason } from "../../domain/host.ts"
import { Folds, PunchShapes } from "../../engine/fold-and-snip.ts"

export const FoldKind = Schema.Literals(Folds)

export const SheetPoint = Schema.Struct({ x: Schema.Number, y: Schema.Number })

export const CutShape = Schema.Struct({ rings: Schema.Array(Schema.Array(SheetPoint)) })

export const Tool = Schema.Literals(["scissors", ...PunchShapes])
export type Tool = typeof Tool.Type

export const Phase = Schema.Literals(["pick", "folding", "snipping", "unfolding", "open"])
export type Phase = typeof Phase.Type

export const Falling = Schema.Struct({ id: Schema.Number, cut: CutShape })
export type Falling = typeof Falling.Type

export const SnipHint = Schema.Literals(["missed", "keep"])

export const FoldAndSnipMessage = UiSchema.TaggedEnum({
  PickedPaper: { paper: Schema.String },
  PickedFold: { fold: FoldKind },
  Ticked: { delta: Schema.Number },
  ChangedMotion: { reduced: Schema.Boolean },
  PickedTool: { tool: Tool },
  ClickedDoll: {},
  PressedPaper: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedPaper: {},
  CompletedFall: { id: Schema.Number },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedUnfold: {},
  ClickedToGallery: {},
  SucceededSaveToGallery: { droppedOldest: Schema.Boolean },
  FailedSaveToGallery: {},
  ClickedPrint: {},
  ClickedSaveFile: {},
  SucceededSaveFile: {},
  FailedSaveFile: { reason: SaveFailureReason },
  ClickedRefold: {},
  ClickedNewPaper: {}
})
export type FoldAndSnipMessage = typeof FoldAndSnipMessage.Type

export const FoldAndSnipModel = Schema.Struct({
  phase: Phase,
  fold: FoldKind,
  paper: Schema.String,
  cuts: Schema.Array(CutShape),
  tool: Tool,
  stroke: Schema.Array(SheetPoint),
  pressing: Schema.Boolean,
  falling: Schema.Array(Falling),
  nextId: Schema.Number,
  anim: Schema.Number,
  reduced: Schema.Boolean,
  hint: Schema.NullOr(SnipHint),
  saved: Schema.Boolean,
  notice: Schema.NullOr(Schema.String),
  startOverOpen: Schema.Boolean
})
export type FoldAndSnipModel = typeof FoldAndSnipModel.Type
