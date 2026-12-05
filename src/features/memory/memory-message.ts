import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { LevelSessionFields } from "../../components/game-kit/level-session.ts"
import { StickerId } from "../../domain/ids.ts"

export const MemoryFace = Schema.TaggedUnion({
  Sticker: { id: StickerId },
  Picture: { image: Schema.String }
})
export type MemoryFace = typeof MemoryFace.Type

const MemoryGameSchema = Schema.Struct({
  faces: Schema.Array(Schema.Number),
  open: Schema.Array(Schema.Number),
  owners: Schema.Array(Schema.NullOr(Schema.Number)),
  moves: Schema.Number,
  players: Schema.Number,
  turn: Schema.Number,
  scores: Schema.Array(Schema.Number)
})

export const MemoryMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedCards: { cards: Schema.Number },
  PickedPlayers: { players: Schema.Number },
  ClickedStart: {},
  ClickedCard: { index: Schema.Number },
  CompletedWaitBeforeFlipBack: {},
  ClickedReady: {},
  ClickedAgain: {},
  ClickedChangeGame: {}
})
export type MemoryMessage = typeof MemoryMessage.Type

const Change = Schema.NullOr(Schema.Literals(["up", "down"]))

export const MemoryModel = Schema.Struct({
  ...LevelSessionFields,
  players: Schema.Number,
  starter: Schema.Number,
  seed: Schema.Number,
  game: Schema.NullOr(MemoryGameSchema),
  art: Schema.Array(MemoryFace),
  handover: Schema.Boolean,
  change: Change
})
export type MemoryModel = typeof MemoryModel.Type
