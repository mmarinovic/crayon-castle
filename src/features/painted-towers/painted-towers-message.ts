import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { emptyStructure } from "../../engine/painted-towers.ts"
import type { Block, Structure } from "../../engine/painted-towers.ts"
import type { Text } from "../../i18n/text.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"

export const Game = "painted-towers" as const
export const config = AppConfig.paintedTowers

const BlockSchema = Schema.Literals(["red", "orange", "yellow", "green", "blue", "purple"])
const Tool = Schema.Literals(["red", "orange", "yellow", "green", "blue", "purple", "eraser"])
export type Tool = typeof Tool.Type
const Result = Schema.Literals(["none", "solved", "oops"])
const Columns = Schema.Array(Schema.Array(BlockSchema))

export const PaintedTowersMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  ClickedSpinLeft: {},
  ClickedSpinRight: {},
  SpunTable: { turns: Schema.Number },
  ClickedSnap: {},
  TappedColumn: { x: Schema.Number, z: Schema.Number },
  PickedTool: { tool: Tool },
  ClickedUndo: {},
  ClickedHint: {},
  TappedNetFace: { index: Schema.Number },
  CompletedWaitForFold: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type PaintedTowersMessage = typeof PaintedTowersMessage.Type

export const PaintedTowersEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const PaintedTowersModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean,
  mistakes: Schema.Number,
  result: Result,
  turns: Schema.Number,
  dragTurns: Schema.Number,
  built: Columns,
  history: Schema.Array(Columns),
  tool: Tool,
  fresh: Schema.NullOr(Schema.Struct({ x: Schema.Number, z: Schema.Number, y: Schema.Number })),
  hint: Schema.Boolean,
  shake: Schema.NullOr(Schema.Number),
  folding: Schema.Boolean,
  snaps: Schema.Number
})
export type PaintedTowersModel = typeof PaintedTowersModel.Type

export const strings = (text: Text) => text.strings.games[Game]

export const blockName = (text: Text, block: Block): string => strings(text).blocks[block]

export const builtOf = (model: PaintedTowersModel, size: number): Structure =>
  model.built.length === size * size ? { size, columns: model.built } : emptyStructure(size)
