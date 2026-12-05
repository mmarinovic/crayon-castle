import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

const IngredientSchema = Schema.Literals(["red", "yellow", "blue", "milk"])
const RecipeSchema = Schema.Struct({
  red: Schema.Number,
  yellow: Schema.Number,
  blue: Schema.Number,
  milk: Schema.Number
})

export const TintScaleMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  AddedDrop: { ingredient: IngredientSchema },
  ClickedPourOut: {},
  ClickedHint: {},
  ...PickedAgeMessage,
  ClickedAgain: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedWaitBeforeNextJar: { round: Schema.Number }
})
export type TintScaleMessage = typeof TintScaleMessage.Type

export const TintScaleModel = Schema.Struct({
  ...LevelSessionFields,
  upcoming: Schema.NullOr(Schema.Number),
  seed: Schema.Number,
  round: Schema.Number,
  added: RecipeSchema,
  mistakes: Schema.Number,
  hints: Schema.Number,
  hint: Schema.NullOr(Schema.Literals(["red", "yellow", "blue", "milk", "empty"])),
  solved: Schema.Boolean,
  finished: Schema.Boolean,
  plops: Schema.Number,
  lastDrop: Schema.NullOr(IngredientSchema),
  wobble: Schema.Number,
  matched: Schema.Array(Schema.String),
  climbed: Schema.Boolean
})
export type TintScaleModel = typeof TintScaleModel.Type
