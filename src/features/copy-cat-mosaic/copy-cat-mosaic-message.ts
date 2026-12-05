import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { Preferences } from "../../domain/preferences.ts"
import { Twists } from "../../engine/copy-cat-mosaic.ts"
import { LevelSessionFields, PickedAgeMessage } from "../../components/game-kit/level-session.ts"

const Phase = Schema.Literals(["ready", "look", "playing", "done", "design"])
const Grid = Schema.Literals(["model", "yours"])

export const CopyCatMosaicMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  ClickedPlay: {},
  ...PickedAgeMessage,
  ClickedColor: { color: Schema.Number },
  ClickedHint: {},
  ClickedPeek: {},
  ClickedReady: {},
  ClickedSpeak: {},
  ClickedNext: {},
  ClickedTogether: {},
  ClickedPass: {},
  ClickedSolo: {},
  ToggledSound: { sound: Schema.Boolean },
  TouchedTile: { grid: Grid, cell: Schema.Number },
  CompletedLook: { round: Schema.Number },
  CompletedPeek: { round: Schema.Number, peek: Schema.Number }
})
export type CopyCatMosaicMessage = typeof CopyCatMosaicMessage.Type

export const CopyCatMosaicEvents = UiSchema.TaggedEnum({
  RequestedBack: {},
  RequestedPreferences: { preferences: Preferences }
})

export const CopyCatMosaicModel = Schema.Struct({
  seed: Schema.Number,
  phase: Phase,
  together: Schema.Boolean,
  ...LevelSessionFields,
  move: Schema.Literals(["up", "down", "stay"]),
  round: Schema.Number,
  rounds: Schema.Number,
  size: Schema.Number,
  colors: Schema.Number,
  twist: Schema.Literals(Twists),
  design: Schema.Array(Schema.Number),
  painted: Schema.Array(Schema.Number),
  color: Schema.Number,
  mistakes: Schema.Number,
  peeks: Schema.Number,
  peeking: Schema.Boolean,
  hintCell: Schema.NullOr(Schema.Number),
  wobble: Schema.Array(Schema.Number),
  wobbles: Schema.Number,
  popCell: Schema.NullOr(Schema.Number),
  pops: Schema.Number
})
export type CopyCatMosaicModel = typeof CopyCatMosaicModel.Type
