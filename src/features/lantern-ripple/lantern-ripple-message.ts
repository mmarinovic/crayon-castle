import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"
import { Preferences } from "../../domain/preferences.ts"
import { LanternPhases } from "../../engine/lantern-ripple.ts"

const Phase = Schema.Literals(LanternPhases)

export const WaitStep = Schema.Literals(["start", "show", "gap", "hold", "move", "lit"])
export type WaitStep = typeof WaitStep.Type

export const LanternRippleMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ...PickedAgeMessage,
  ClickedLantern: { spot: Schema.Number },
  ClickedColor: { color: Schema.Number },
  ClickedShowAgain: {},
  ClickedNewLanterns: {},
  ClickedNext: {},
  ToggledSound: { sound: Schema.Boolean },
  CompletedLanternWait: { step: WaitStep, round: Schema.Number, trial: Schema.Number }
})
export type LanternRippleMessage = typeof LanternRippleMessage.Type

export const LanternRippleEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

export const LanternRippleModel = Schema.Struct({
  phase: Phase,
  ...LevelSessionFields,
  roundLevel: Schema.Number,
  seed: Schema.Number,
  round: Schema.Number,
  trial: Schema.Number,
  step: Schema.Number,
  glowing: Schema.Boolean,
  turned: Schema.Boolean,
  lit: Schema.Array(Schema.Number),
  picked: Schema.NullOr(Schema.Number),
  mistakes: Schema.Number,
  stepMisses: Schema.Number,
  roundMistakes: Schema.Number,
  rose: Schema.Boolean,
  miss: Schema.NullOr(Schema.Number),
  misses: Schema.Number,
  nudges: Schema.Number
})
export type LanternRippleModel = typeof LanternRippleModel.Type
