import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { SaveFailureReason } from "../../domain/host.ts"
import { WindowDesigns } from "../../engine/stained-glass.ts"

export const Design = Schema.Literals(WindowDesigns)

export const ScenePoint = Schema.Struct({ x: Schema.Number, y: Schema.Number })
export type ScenePoint = typeof ScenePoint.Type

export const LeadSegment = Schema.Struct({ a: ScenePoint, b: ScenePoint })

export const Fills = Schema.Array(Schema.NullOr(Schema.String))

export const Snapshot = Schema.Struct({ segments: Schema.Array(LeadSegment), fills: Fills })
export type Snapshot = typeof Snapshot.Type

export const GlassTool = Schema.Literals(["glass", "lead"])
export type GlassTool = typeof GlassTool.Type

export const Drag = Schema.Literals(["none", "sun", "lead"])

export const Sparkle = Schema.Struct({ pane: Schema.Number, key: Schema.Number })
export type Sparkle = typeof Sparkle.Type

export const StainedGlassMessage = UiSchema.TaggedEnum({
  PickedDesign: { design: Design },
  ClickedChangeWindow: {},
  PickedGlass: { glass: Schema.String },
  ClickedLeadTool: {},
  ClickedSun: {},
  ClickedMoon: {},
  PressedScene: { x: Schema.Number, y: Schema.Number },
  MovedPointer: { x: Schema.Number, y: Schema.Number },
  ReleasedScene: {},
  CompletedSparkle: { key: Schema.Number },
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDone: {},
  SucceededFinishWindow: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishWindow: {},
  ClickedSaveWindow: {},
  SucceededSaveWindow: {},
  FailedSaveWindow: { reason: SaveFailureReason },
  ClickedPrintWindow: {},
  ClickedNewWindow: {},
  ClickedKeepColoring: {}
})
export type StainedGlassMessage = typeof StainedGlassMessage.Type

export const StainedGlassModel = Schema.Struct({
  design: Schema.NullOr(Design),
  segments: Schema.Array(LeadSegment),
  fills: Fills,
  glass: Schema.String,
  tool: GlassTool,
  sun: Schema.Number,
  night: Schema.Boolean,
  movedSun: Schema.Boolean,
  drag: Drag,
  leadStart: Schema.NullOr(ScenePoint),
  leadEnd: Schema.NullOr(ScenePoint),
  history: Schema.Array(Snapshot),
  sparkle: Schema.NullOr(Sparkle),
  shine: Schema.Number,
  startOverOpen: Schema.Boolean,
  finishedOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String)
})
export type StainedGlassModel = typeof StainedGlassModel.Type
