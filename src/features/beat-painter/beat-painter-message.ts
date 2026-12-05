import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"

const Phase = Schema.Literals(["ready", "playing", "finished"])
export const Feedback = Schema.Literals(["listen", "tap", "steady", "wobbly", "quiet", "faster", "slower"])
export type Feedback = typeof Feedback.Type
const Kind = Schema.Literals(["bloom", "dot"])

export const BeatPainterMessage = UiSchema.TaggedEnum({
  ...PickedAgeMessage,
  ClickedStart: {},
  ClickedSpeak: {},
  BeatBoard: { index: Schema.Number },
  TappedBoard: { kind: Kind },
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
  ClickedAnotherSong: {}
})
export type BeatPainterMessage = typeof BeatPainterMessage.Type

export const BeatPainterModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  song: Schema.Number,
  blooms: Schema.Number,
  phraseBlooms: Schema.Number,
  phraseDots: Schema.Number,
  phrases: Schema.Number,
  feedback: Schema.NullOr(Feedback),
  bumped: Schema.Boolean,
  ink: HexColor,
  colorsOpen: Schema.Boolean,
  strokes: Schema.Number,
  startOverOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String)
})
export type BeatPainterModel = typeof BeatPainterModel.Type
