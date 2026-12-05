import { Schema } from "effect"
import { AgeBand } from "../../domain/age-band.ts"

export const LevelSessionFields = {
  band: Schema.NullOr(AgeBand),
  level: Schema.NullOr(Schema.Number),
  wins: Schema.Number,
  struggles: Schema.Number
}

export const PickedAgeMessage = {
  PickedAge: { band: AgeBand }
}

export const AgeMenuMessages = {
  ToggledAge: {},
  ...PickedAgeMessage
}
