import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { BowColorIds, KiteColorIds, KitePatternIds, KiteShapeIds } from "../../constants/kite-maker.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "kite-maker" as const
export const config = AppConfig.kiteMaker

const ShapeSchema = Schema.Literals(KiteShapeIds)
const ColorSchema = Schema.Literals(KiteColorIds)
const PatternSchema = Schema.Literals(KitePatternIds)
const BowSchema = Schema.Literals(BowColorIds)

export const KitePhase = Schema.Literals(["shape", "decorate", "tail", "flying"])
export type KitePhase = typeof KitePhase.Type

export const KiteMakerMessage = UiSchema.TaggedEnum({
  ClickedBack: {},
  PickedShape: { shape: ShapeSchema },
  PickedColor: { color: ColorSchema },
  PickedPattern: { pattern: PatternSchema },
  TappedPanel: { index: Schema.Number },
  ClickedTail: {},
  ClickedRepaint: {},
  PickedBow: { bow: BowSchema },
  ClickedRemoveBow: {},
  ClickedFly: {},
  CompletedWaitForGust: { gust: Schema.Number },
  SucceededSaveKite: { droppedOldest: Schema.Boolean },
  FailedSaveKite: {},
  ClickedAgain: {}
})
export type KiteMakerMessage = typeof KiteMakerMessage.Type

export const KiteMakerEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const PanelPaintSchema = Schema.Struct({ color: ColorSchema, pattern: PatternSchema })

export const KiteMakerModel = Schema.Struct({
  phase: KitePhase,
  shape: ShapeSchema,
  panels: Schema.Array(Schema.NullOr(PanelPaintSchema)),
  color: ColorSchema,
  pattern: PatternSchema,
  bows: Schema.Array(BowSchema),
  gust: Schema.Number,
  painted: Schema.NullOr(Schema.Number),
  finished: Schema.Boolean,
  notice: Schema.NullOr(Schema.String)
})
export type KiteMakerModel = typeof KiteMakerModel.Type

export const strings = (text: Text) => text.strings.games[Game]
