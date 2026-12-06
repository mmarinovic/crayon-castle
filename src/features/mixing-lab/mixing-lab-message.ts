import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"

const Pigment = Schema.Literals(["red", "yellow", "blue", "white", "black"])

export const DropsSchema = Schema.Struct({
  red: Schema.Number,
  yellow: Schema.Number,
  blue: Schema.Number,
  white: Schema.Number,
  black: Schema.Number
})

export const LabMode = Schema.Literals(["challenge", "free"])
export type LabMode = typeof LabMode.Type

export const KeptColor = Schema.Struct({ color: Schema.String, drops: DropsSchema })
export type KeptColor = typeof KeptColor.Type

export const MixingLabMessage = UiSchema.TaggedEnum({
  PickedMode: { mode: LabMode },
  AddedDrop: { pigment: Pigment },
  ClickedEmpty: {},
  ClickedHint: {},
  ClickedNext: {},
  ClickedAgain: {},
  ClickedKeep: {},
  ClickedUseColor: {},
  PickedKept: { index: Schema.Number }
})
export type MixingLabMessage = typeof MixingLabMessage.Type

export const MixingLabEvents = UiSchema.TaggedEnum({
  RequestedPreferences: { preferences: Preferences }
})
export type MixingLabEvents = typeof MixingLabEvents.Type
