import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { WarmCoolLevels } from "../../engine/warm-and-cool.ts"
import type { WarmCoolRules } from "../../engine/warm-and-cool.ts"
import { ScenePaths } from "./components/paint-scene.ts"

const Level = Schema.Literals(WarmCoolLevels)
const SideSchema = Schema.Literals(["warm", "cool"])

export const warmCoolRules: WarmCoolRules = {
  ...AppConfig.warmAndCool,
  parts: { warm: ScenePaths.warm.length, cool: ScenePaths.cool.length }
}

export const WarmAndCoolMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedLevel: { level: Level },
  ClickedAllLevels: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedHint: {},
  PickedItem: { id: Schema.String },
  TappedSide: { side: SideSchema },
  DroppedItem: { item: Schema.String, target: Schema.NullOr(Schema.String) },
  PickedCrayon: { color: Schema.String },
  PaintedPart: { index: Schema.Number }
})
export type WarmAndCoolMessage = typeof WarmAndCoolMessage.Type

const Landed = Schema.Struct({ id: Schema.String, side: SideSchema })

export const WarmAndCoolModel = Schema.Struct({
  level: Schema.NullOr(Level),
  seed: Schema.Number,
  landed: Schema.Array(Landed),
  selected: Schema.NullOr(Schema.String),
  misses: Schema.Number,
  hint: Schema.Boolean,
  last: Schema.NullOr(Schema.String),
  missed: Schema.NullOr(Schema.String),
  oops: Schema.Number,
  crayon: Schema.String,
  fills: Schema.Array(Schema.String),
  fresh: Schema.NullOr(Schema.Number),
  won: Schema.Array(Schema.String)
})
export type WarmAndCoolModel = typeof WarmAndCoolModel.Type
