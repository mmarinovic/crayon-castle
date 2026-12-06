import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { ToppingIds } from "../../constants/pizza-maker.ts"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { freeOrder, makePizzaOrder } from "../../engine/pizza-maker.ts"
import type { PizzaOrder } from "../../engine/pizza-maker.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "pizza-maker" as const
export const config = AppConfig.pizzaMaker

const ToppingSchema = Schema.Literals(ToppingIds)

export const PizzaMakerMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedTopping: { topping: ToppingSchema },
  PickedHalf: { half: Schema.Number },
  TappedPlaced: { index: Schema.Number },
  ClickedServe: {},
  ClickedFreePizza: {},
  ClickedOrders: {},
  ClickedBake: {},
  ClickedFreshPizza: {},
  CompletedWaitBeforeNextRound: { round: Schema.Number },
  ClickedAgain: {}
})
export type PizzaMakerMessage = typeof PizzaMakerMessage.Type

export const PizzaMakerEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const PlacedSchema = Schema.Struct({ topping: ToppingSchema, half: Schema.Number, spot: Schema.Number })

export const PizzaMakerModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  round: Schema.Number,
  free: Schema.Boolean,
  half: Schema.Number,
  placed: Schema.Array(PlacedSchema),
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.Struct({ half: Schema.Number, topping: ToppingSchema })),
  full: Schema.Boolean,
  solved: Schema.Boolean,
  dealt: Schema.NullOr(Schema.Number),
  baked: Schema.Boolean,
  finished: Schema.Boolean,
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type PizzaMakerModel = typeof PizzaMakerModel.Type

export const freshRound = {
  half: 0,
  placed: [],
  mistakes: 0,
  oops: 0,
  missed: null,
  full: false,
  solved: false,
  dealt: null,
  baked: false
} as const

export const strings = (text: Text) => text.strings.games[Game]

export const orderOf = (model: PizzaMakerModel, level: number): PizzaOrder =>
  model.free ? freeOrder : makePizzaOrder(model.dealt ?? level, model.seed)
