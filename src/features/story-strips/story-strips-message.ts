import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { findStory } from "../../constants/story-strips.ts"
import type { StoryArt } from "../../constants/story-strips.ts"
import { SaveFailureReason } from "../../domain/host.ts"
import { HexColor } from "../../domain/coloring.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { PadDrawer, PadDrawerId } from "../../components/game-kit/pad-kit.ts"
import { levelAt } from "../../engine/staircase.ts"
import { stripShape } from "../../engine/story-strips.ts"
import type { MissingPlace, StoryLevel } from "../../engine/story-strips.ts"

export const Game = "story-strips" as const

const Phase = Schema.Literals(["pick", "order", "draw", "tell", "finished"])
export const WaitStep = Schema.Literals(["wrong", "placed"])

export const StoryStripsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...PickedAgeMessage,
  ClickedSpeak: {},
  ClickedPlay: {},
  PickedStory: { id: Schema.String },
  ClickedStories: {},
  ClickedCard: { panel: Schema.Number },
  ClickedSlot: { slot: Schema.Number },
  DroppedPanel: { panel: Schema.Number, slot: Schema.NullOr(Schema.Number) },
  ClickedHint: {},
  CompletedStoryWait: { step: WaitStep, round: Schema.Number },
  ChangedPad: { undoable: Schema.Number, strokes: Schema.Number },
  PickedCrayon: { ink: HexColor },
  PickedBrushSize: { px: Schema.Number },
  OpenedDrawer: { drawer: PadDrawerId },
  ClosedDrawer: {},
  ClickedUndo: {},
  ClickedStartOver: {},
  RequestedCloseStartOver: {},
  ClickedConfirmStartOver: {},
  ClickedDrawDone: {},
  SucceededFinishStoryStrip: { image: Schema.String, drawing: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishStoryStrip: {},
  ClickedTellNext: {},
  ClickedTellPrevious: {},
  ToggledTellSelf: { tellSelf: Schema.Boolean },
  ClickedTheEnd: {},
  ClickedSaveStrip: {},
  SucceededSaveStoryStrip: {},
  FailedSaveStoryStrip: { reason: SaveFailureReason },
  ClickedPrint: {}
})
export type StoryStripsMessage = typeof StoryStripsMessage.Type

export const StoryStripsEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const StoryStripsModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  roundLevel: Schema.Number,
  change: Schema.Literals(["up", "down", "same"]),
  round: Schema.Number,
  storyId: Schema.String,
  seed: Schema.Number,
  tray: Schema.Array(Schema.Number),
  placed: Schema.Array(Schema.NullOr(Schema.Number)),
  selected: Schema.NullOr(Schema.Number),
  misses: Schema.Number,
  hints: Schema.Number,
  wrong: Schema.NullOr(Schema.Number),
  hinted: Schema.Boolean,
  ink: HexColor,
  brushSize: Schema.Number,
  undoable: Schema.Number,
  strokes: Schema.Number,
  drawer: PadDrawer,
  startOverOpen: Schema.Boolean,
  drawing: Schema.NullOr(Schema.String),
  image: Schema.NullOr(Schema.String),
  tell: Schema.Number,
  tellSelf: Schema.Boolean,
  seen: Schema.Array(Schema.String),
  notice: Schema.NullOr(Schema.String)
})
export type StoryStripsModel = typeof StoryStripsModel.Type

export const levelOf = (level: number): StoryLevel => levelAt(AppConfig.storyStrips.levels, level)

export interface Round {
  readonly story: StoryArt
  readonly level: StoryLevel
  readonly missing: MissingPlace
  readonly blank: number
  readonly slots: number
}

export const roundOf = (model: StoryStripsModel): Round => {
  const story = findStory(model.storyId)
  const level = levelOf(model.roundLevel)
  return { story, level, ...stripShape(level, story.panels.length) }
}
