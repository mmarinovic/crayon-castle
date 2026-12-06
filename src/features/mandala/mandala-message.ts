import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AgeMenuMessages, LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { MandalaColorIds } from "../../constants/mandala.ts"

export const MandalaMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ...AgeMenuMessages,
  PickedCrayon: { color: Schema.String },
  TappedArea: { area: Schema.Number },
  SucceededFinishMandala: { droppedOldest: Schema.Boolean },
  FailedFinishMandala: {},
  CompletedWaitForReveal: { seed: Schema.Number },
  ClickedNewMandala: {}
})
export type MandalaMessage = typeof MandalaMessage.Type

export const MandalaEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const MandalaModel = Schema.Struct({
  ...LevelSessionFields,
  seed: Schema.Number,
  picked: Schema.Literals(MandalaColorIds),
  fills: Schema.Array(Schema.NullOr(Schema.String)),
  painted: Schema.NullOr(Schema.Struct({ area: Schema.Number, count: Schema.Number })),
  strokes: Schema.Number,
  finished: Schema.Boolean,
  solvedLevel: Schema.NullOr(Schema.Number),
  cardOpen: Schema.Boolean,
  notice: Schema.NullOr(Schema.String),
  ageOpen: Schema.Boolean,
  bumped: Schema.Boolean
})
export type MandalaModel = typeof MandalaModel.Type
