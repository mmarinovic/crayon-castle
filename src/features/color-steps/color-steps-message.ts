import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { StepsLevels } from "../../constants/color-steps.ts"
import type { StepsLevel } from "../../constants/color-steps.ts"
import { stepsTiles } from "../../engine/color-steps.ts"
import type { StepsTiles } from "../../engine/color-steps.ts"
import { sameStartForEveryAge } from "../../engine/level-session.ts"
import type { LevelRules } from "../../engine/level-session.ts"
import { LevelSessionFields } from "../../components/game-kit/level-session.ts"

export const Game = "color-steps" as const

export const ColorStepsMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedLevel: { index: Schema.Number },
  PressedTile: { position: Schema.Number },
  DraggedTile: { x: Schema.Number, y: Schema.Number, over: Schema.NullOr(Schema.Number) },
  ReleasedTile: { over: Schema.NullOr(Schema.Number), moved: Schema.Boolean },
  ClickedHint: {},
  ClickedShuffle: {},
  ClickedNext: {},
  ClickedAllLevels: {},
  ToggledSound: { sound: Schema.Boolean }
})
export type ColorStepsMessage = typeof ColorStepsMessage.Type

export const ladder: LevelRules = {
  minLevel: 1,
  maxLevel: StepsLevels.length,
  ...AppConfig.colorSteps.stairs,
  ages: sameStartForEveryAge(1)
}

const Offset = Schema.Struct({ x: Schema.Number, y: Schema.Number })
const Hint = Schema.Struct({ from: Schema.Number, to: Schema.Number })

export const ColorStepsModel = Schema.Struct({
  index: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  order: Schema.Array(Schema.Number),
  selected: Schema.NullOr(Schema.Number),
  held: Schema.NullOr(Schema.Number),
  drag: Schema.NullOr(Offset),
  over: Schema.NullOr(Schema.Number),
  hint: Schema.NullOr(Hint),
  moved: Schema.Array(Schema.Number),
  nudged: Schema.NullOr(Schema.Number),
  nudges: Schema.Number,
  solved: Schema.Array(Schema.String),
  hints: Schema.Number,
  ...LevelSessionFields,
  upcoming: Schema.NullOr(Schema.Number)
})
export type ColorStepsModel = typeof ColorStepsModel.Type

export interface Puzzle extends StepsTiles {
  readonly level: StepsLevel
}

export const puzzleOf = (index: number | null): Puzzle | null => {
  const level = index === null ? undefined : StepsLevels[index]
  return level === undefined ? null : { level, ...stepsTiles(level) }
}
