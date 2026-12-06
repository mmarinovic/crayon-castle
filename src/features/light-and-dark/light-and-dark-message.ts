import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { ShadeHueIds } from "../../constants/light-and-dark.ts"
import type { ShadeHueId } from "../../constants/light-and-dark.ts"
import type { MatchFeeling, ShadeStep } from "../../engine/light-and-dark.ts"
import { indexedDragIds } from "../../board/gestures/drag-ids.ts"

export const Modes = ["make", "order", "match"] as const
export const Mode = Schema.Literals(Modes)
export type Mode = typeof Mode.Type
const Hue = Schema.Literals(ShadeHueIds)
const Paint = Schema.Literals(["white", "black"])
const Step = Schema.NullOr(Schema.Literals(["white", "black", "empty"]))

export const JarDragIds = indexedDragIds("jar")

export const RungDragIds = indexedDragIds("rung")

export const LightAndDarkMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  PickedMode: { mode: Mode },
  ClickedAllModes: {},
  PickedHue: { hue: Hue },
  AddedDrop: { paint: Paint },
  ClickedPour: {},
  ClickedEmpty: {},
  ClickedHint: {},
  ClickedNext: {},
  ClickedAgain: {},
  PickedJarCount: { count: Schema.Number },
  PickedJar: { rung: Schema.Number },
  TappedRung: { rung: Schema.Number },
  DroppedJar: { item: Schema.String, target: Schema.NullOr(Schema.String) }
})
export type LightAndDarkMessage = typeof LightAndDarkMessage.Type

export const LightAndDarkModel = Schema.Struct({
  mode: Schema.NullOr(Mode),
  hue: Hue,
  drops: Schema.Struct({ white: Schema.Number, black: Schema.Number }),
  lastDrop: Schema.NullOr(Paint),
  dropKey: Schema.Number,
  shelf: Schema.Array(Schema.String),
  poured: Schema.NullOr(Schema.String),
  jarCount: Schema.Number,
  seed: Schema.Number,
  placed: Schema.Array(Schema.Number),
  selected: Schema.NullOr(Schema.Number),
  wrong: Schema.NullOr(Schema.Number),
  wiggles: Schema.Number,
  misses: Schema.Number,
  hint: Schema.Boolean,
  step: Step,
  round: Schema.Number,
  won: Schema.Array(Schema.String)
})
export type LightAndDarkModel = typeof LightAndDarkModel.Type

export interface ShadeLab {
  readonly orderHue: ShadeHueId
  readonly rungs: ReadonlyArray<string>
  readonly tray: ReadonlyArray<number>
  readonly jar: string
  readonly target: string
  readonly feeling: MatchFeeling
  readonly advice: ShadeStep | null
  readonly finished: boolean
  readonly hintRung: number | null
}
