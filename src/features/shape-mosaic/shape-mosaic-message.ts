import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { DesignNames } from "../../constants/shape-mosaic.ts"
import { Preferences } from "../../domain/preferences.ts"
import { MosaicShapes } from "../../engine/shape-mosaic.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

const Phase = Schema.Literals(["ready", "playing", "done", "free"])
const Spot = Schema.Literals(["tray", "loose", "placed"])
const Shape = Schema.Literals(MosaicShapes)

const MosaicPiece = Schema.Struct({
  id: Schema.Number,
  shape: Shape,
  x: Schema.Number,
  y: Schema.Number,
  turn: Schema.Number,
  flip: Schema.Boolean,
  spot: Spot,
  home: Schema.Number,
  slot: Schema.NullOr(Schema.Number),
  glass: Schema.Number
})

const MosaicDrag = Schema.Struct({
  id: Schema.Number,
  x: Schema.Number,
  y: Schema.Number,
  dx: Schema.Number,
  dy: Schema.Number,
  moved: Schema.Boolean,
  wide: Schema.Boolean
})

export const Pane = Schema.Struct({
  shape: Shape,
  x: Schema.Number,
  y: Schema.Number,
  turn: Schema.Number,
  flip: Schema.Boolean,
  glass: Schema.Number
})

export const ShapeMosaicMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ...PickedAgeMessage,
  ClickedTurn: {},
  ClickedFlip: {},
  ClickedHint: {},
  ClickedSpeak: {},
  ClickedNext: {},
  ClickedFree: {},
  ClickedPuzzles: {},
  ClickedClear: {},
  ClickedSave: {},
  ToggledSound: { sound: Schema.Boolean },
  PressedPiece: { id: Schema.Number, x: Schema.Number, y: Schema.Number, wide: Schema.Boolean },
  DraggedPiece: { x: Schema.Number, y: Schema.Number },
  ReleasedPiece: { x: Schema.Number, y: Schema.Number, moved: Schema.Boolean },
  SucceededSaveMosaic: { droppedOldest: Schema.Boolean },
  FailedSaveMosaic: {}
})
export type ShapeMosaicMessage = typeof ShapeMosaicMessage.Type

export const ShapeMosaicEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

export const ShapeMosaicModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  move: Schema.Literals(["up", "down", "stay"]),
  design: Schema.Literals(DesignNames),
  played: Schema.Array(Schema.String),
  seed: Schema.Number,
  cells: Schema.Array(Shape),
  pieces: Schema.Array(MosaicPiece),
  nextId: Schema.Number,
  drag: Schema.NullOr(MosaicDrag),
  selected: Schema.NullOr(Schema.Number),
  misses: Schema.Number,
  hints: Schema.Number,
  hintSlot: Schema.NullOr(Schema.Number),
  popped: Schema.NullOr(Schema.Number),
  pops: Schema.Number,
  nudge: Schema.NullOr(Schema.Number),
  notice: Schema.NullOr(Schema.String)
})
export type ShapeMosaicModel = typeof ShapeMosaicModel.Type
