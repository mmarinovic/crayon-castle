import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { MoodIds, SceneIds, StageLayers } from "../../constants/mood-stage.ts"
import type { StageLook } from "../../engine/mood-stage.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { SaveFailureReason } from "../../domain/host.ts"

export const Scene = Schema.Literals(SceneIds)
export const Mood = Schema.Literals(MoodIds)
export const LayerPick = Schema.Literals([...StageLayers, "world"])
const HarmonySchema = Schema.Literals(["free", "mono", "analogous", "complementary", "triadic"])

const ColorsSchema = Schema.Struct({
  sky: Schema.String,
  far: Schema.String,
  ground: Schema.String,
  glow: Schema.String
})

const LookSchema = Schema.Struct({ scene: Scene, colors: ColorsSchema, time: Schema.Number, depth: Schema.Boolean })

export const MoodStageModel = Schema.Struct({
  screen: Schema.Literals(["pick", "play"]),
  scene: Scene,
  mood: Mood,
  colors: ColorsSchema,
  time: Schema.Number,
  depth: Schema.Boolean,
  harmony: HarmonySchema,
  layer: LayerPick,
  changes: Schema.Number,
  ...LevelSessionFields,
  ageOpen: Schema.Boolean,
  script: Schema.Array(LookSchema),
  playing: Schema.NullOr(Schema.Number),
  finishedOpen: Schema.Boolean,
  finished: Schema.NullOr(Schema.String),
  notice: Schema.NullOr(Schema.String),
  unlocked: Schema.Boolean,
  faceKey: Schema.Number,
  seed: Schema.Number
})
export type MoodStageModel = typeof MoodStageModel.Type

export const MoodStageMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ...AgeMenuMessages,
  PickedScene: { scene: Scene },
  ClickedAllScenes: {},
  PickedLayer: { layer: LayerPick },
  PickedColor: { color: Schema.String },
  TappedStage: { key: Schema.String },
  MovedTime: { time: Schema.Number },
  ReleasedTime: { time: Schema.Number },
  PickedHarmony: { harmony: HarmonySchema },
  ToggledDepth: {},
  ClickedFace: {},
  ClickedNewMood: {},
  ClickedSnap: {},
  ClickedPlayStory: {},
  ClickedStopStory: {},
  CompletedStoryStep: { index: Schema.Number },
  ClickedDone: {},
  SucceededFinishMoodStage: { image: Schema.String, droppedOldest: Schema.Boolean },
  FailedFinishMoodStage: {},
  ClickedSaveStage: {},
  SucceededSaveMoodStage: {},
  FailedSaveMoodStage: { reason: SaveFailureReason },
  ClickedPrintStage: {},
  ClickedNewShow: {},
  ClickedKeepPainting: {}
})
export type MoodStageMessage = typeof MoodStageMessage.Type

export const lookOf = (model: MoodStageModel): StageLook => ({
  scene: model.scene,
  colors: model.colors,
  time: model.time,
  depth: model.depth
})

export const shownLook = (model: MoodStageModel): StageLook =>
  model.playing === null ? lookOf(model) : (model.script[model.playing] ?? lookOf(model))
