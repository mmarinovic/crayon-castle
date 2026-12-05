import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { HexColor } from "../../domain/coloring.ts"
import { FreezeCues } from "../../engine/freeze-paint.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const Game = "freeze-paint" as const
export const config = AppConfig.freezePaint

const Phase = Schema.Literals(["ready", "playing", "finished"])
const Cue = Schema.Literals(FreezeCues)
const Feedback = Schema.Literals(["frozen", "slipped", "rushed", "strayed"])
export type Feedback = typeof Feedback.Type

export const FreezePaintMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ...PickedAgeMessage,
  ClickedStart: {},
  ClickedSpeak: {},
  CompletedWaitForCue: { run: Schema.Number, step: Schema.Number },
  PaintedBoard: {},
  SlippedBoard: {},
  RushedBoard: {},
  StrayedBoard: {},
  ChangedBoard: { strokes: Schema.Number },
  PickedCrayon: { ink: HexColor },
  OpenedColors: {},
  ClosedColors: {},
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
  ClickedNewPainting: {},
  ClickedPlayAgain: {}
})
export type FreezePaintMessage = typeof FreezePaintMessage.Type

export const FreezePaintModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  run: Schema.Number,
  seed: Schema.Number,
  step: Schema.Number,
  cue: Schema.NullOr(Cue),
  patches: Schema.Boolean,
  painted: Schema.Number,
  slips: Schema.Number,
  frozen: Schema.Number,
  freezes: Schema.Number,
  sparkles: Schema.Number,
  feedback: Schema.NullOr(Feedback),
  bumped: Schema.Boolean,
  ink: HexColor,
  colorsOpen: Schema.Boolean,
  strokes: Schema.Number,
  startOverOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String)
})
export type FreezePaintModel = typeof FreezePaintModel.Type
