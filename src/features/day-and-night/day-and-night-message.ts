import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { NightPartIds, PhaseIds } from "../../constants/day-and-night.ts"

export const DayAndNightMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  TappedPart: { part: Schema.Literals(NightPartIds) },
  CompletedWaitForNightfall: { seed: Schema.Number },
  SucceededSaveDayNight: { droppedOldest: Schema.Boolean },
  FailedSaveDayNight: {},
  ClickedAgain: {}
})
export type DayAndNightMessage = typeof DayAndNightMessage.Type

export const DayAndNightEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

const PartFillSchema = Schema.Struct({ part: Schema.String, crayon: Schema.String })

export const DayAndNightModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  phase: Schema.Literals(PhaseIds),
  day: Schema.Array(PartFillSchema),
  night: Schema.Array(PartFillSchema),
  picked: Schema.NullOr(Schema.String),
  needCrayon: Schema.Boolean,
  setting: Schema.Boolean,
  mistakes: Schema.Number,
  oops: Schema.Number,
  missed: Schema.NullOr(Schema.String),
  finished: Schema.Boolean,
  solvedLevel: Schema.NullOr(Schema.Number),
  notice: Schema.NullOr(Schema.String),
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type DayAndNightModel = typeof DayAndNightModel.Type
