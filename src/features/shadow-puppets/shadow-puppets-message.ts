import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { PuppetIds, Puppets } from "../../constants/shadow-puppets.ts"
import type { PuppetLook } from "../../constants/shadow-puppets.ts"
import { Preferences } from "../../domain/preferences.ts"
import { glideScene, movable, partOutline, scalePoints } from "../../engine/shadow-puppets.ts"
import type { Arena, Challenge, Movable, Scene } from "../../engine/shadow-puppets.ts"
import type { Point } from "../../engine/geometry.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

export const Game = "shadow-puppets" as const
export const config = AppConfig.shadowPuppets

export type Layout = "wide" | "tall"

const Phase = Schema.Literals(["ready", "playing", "done", "show"])
const Change = Schema.Literals(["up", "down", "same"])
const LayoutSchema = Schema.Literals(["wide", "tall"])

const LampSchema = Schema.Struct({ x: Schema.Number, height: Schema.Number, light: Schema.Number })
const PoseSchema = Schema.Struct({ x: Schema.Number, depth: Schema.Number })

export const ShadowPuppetsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ClickedShow: {},
  ...PickedAgeMessage,
  ClickedAnswer: { answer: Schema.String },
  ClickedHint: {},
  ClickedSkip: {},
  ClickedSpeak: {},
  ClickedPuppet: {},
  ToggledLamp: { light: Schema.Number },
  ClickedNext: {},
  ToggledSound: { sound: Schema.Boolean },
  PressedStage: { x: Schema.Number, y: Schema.Number, layout: LayoutSchema },
  DraggedStage: { x: Schema.Number, y: Schema.Number, layout: LayoutSchema },
  ReleasedStage: {},
  Ticked: { count: Schema.Number, frame: Schema.Number },
  CompletedWait: { count: Schema.Number, step: Schema.Literals(["next", "slow"]) }
})
export type ShadowPuppetsMessage = typeof ShadowPuppetsMessage.Type

export const ShadowPuppetsEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

const Grab = Schema.TaggedUnion({
  Lamp: { index: Schema.Number, dx: Schema.Number, dy: Schema.Number },
  Puppet: { dx: Schema.Number, dy: Schema.Number }
})

export const ShadowPuppetsModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  seed: Schema.Number,
  count: Schema.Number,
  played: Schema.Number,
  lamps: Schema.Array(LampSchema),
  pose: PoseSchema,
  puppet: Schema.Number,
  grab: Schema.NullOr(Grab),
  answer: Schema.NullOr(Schema.String),
  frame: Schema.Number,
  solved: Schema.Boolean,
  mistakes: Schema.Number,
  hinted: Schema.Boolean,
  slow: Schema.Boolean,
  change: Change,
  said: Schema.String
})
export type ShadowPuppetsModel = typeof ShadowPuppetsModel.Type

export const arenaOf = (layout: Layout): Arena => ({ stage: config.stages[layout], limits: config.limits[layout] })

export const lookOf = (puppet: number): PuppetLook => Puppets[PuppetIds[puppet % PuppetIds.length] ?? "bunny"]

export const partsOf = (puppet: number, layout: Layout): ReadonlyArray<ReadonlyArray<Point>> =>
  lookOf(puppet).parts.map((part) => scalePoints(partOutline(part, config.outlineStep), config.puppetScale[layout]))

export const outlineOf = (puppet: number, layout: Layout): ReadonlyArray<Point> => partsOf(puppet, layout).flat()

export const sceneOf = (model: ShadowPuppetsModel, challenge: Challenge | null): Scene =>
  challenge === null || model.phase !== "playing" || model.answer === null
    ? { lamps: model.lamps, pose: model.pose }
    : glideScene({ lamps: model.lamps, pose: model.pose }, challenge, model.frame / config.frames)

export const canMove = (model: ShadowPuppetsModel, challenge: Challenge | null): Movable =>
  movable(model.phase === "show" ? "show" : model.phase === "playing" && !model.solved ? "active" : "idle", challenge)
