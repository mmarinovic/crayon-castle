import { UiSchema } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { HexColor } from "../../domain/coloring.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { SquiggleModes, SquigglePhases, SquigglePlayers, TalkPrompts } from "../../engine/squiggle-together.ts"

export const Game = "squiggle-together" as const

const Phase = Schema.Literals(SquigglePhases)
const Mode = Schema.Literals(SquiggleModes)
const Player = Schema.Literals(SquigglePlayers)
const Prompt = Schema.Literals(TalkPrompts)

export const SquiggleTogetherMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...PickedAgeMessage,
  ClickedSpeak: {},
  PickedMode: { mode: Mode },
  ChangedPad: { undoable: Schema.Number, strokes: Schema.Number },
  PickedCrayon: { ink: HexColor },
  PickedBrushSize: { px: Schema.Number },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedPass: {},
  ClickedReady: {},
  ClickedNewSquiggle: {},
  ClickedPictureDone: {},
  ClickedPrompt: { prompt: Prompt },
  ClickedSpeakPrompt: { prompt: Prompt },
  UpdatedCaption: { value: Schema.String },
  ClickedKeep: {},
  SucceededFinishSquiggleArt: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishSquiggleArt: {},
  ClickedSaveDrawing: {},
  SucceededSaveSquiggleArt: {},
  FailedSaveSquiggleArt: { reason: SaveFailureReason },
  ClickedPrint: {},
  ClickedSwap: {},
  ClickedModes: {}
})
export type SquiggleTogetherMessage = typeof SquiggleTogetherMessage.Type
export type H = Html.H<SquiggleTogetherMessage>

export const SquiggleTogetherModel = Schema.Struct({
  phase: Phase,
  mode: Mode,
  ...LevelSessionFields,
  squiggler: Player,
  round: Schema.Number,
  seed: Schema.Number,
  ink: HexColor,
  brushSize: Schema.Number,
  undoable: Schema.Number,
  strokes: Schema.Number,
  drawer: PadDrawer,
  startOverOpen: Schema.Boolean,
  asked: Schema.NullOr(Prompt),
  caption: Schema.String,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String)
})
export type SquiggleTogetherModel = typeof SquiggleTogetherModel.Type
