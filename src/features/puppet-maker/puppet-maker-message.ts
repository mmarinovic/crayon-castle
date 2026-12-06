import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppConfig } from "../../config.ts"
import { EyeIds, HairIds, HatIds, MouthIds, PuppetColorIds, PuppetKindIds } from "../../constants/puppet-maker.ts"
import { PuppetStepIds } from "../../engine/puppet-maker.ts"
import type { Text } from "../../i18n/text.ts"

export const Game = "puppet-maker" as const
export const config = AppConfig.puppetMaker

const StepSchema = Schema.Literals(PuppetStepIds)
const KindSchema = Schema.Literals(PuppetKindIds)
const ColorSchema = Schema.Literals(PuppetColorIds)
const EyesSchema = Schema.Literals(EyeIds)
const MouthSchema = Schema.Literals(MouthIds)
const HairSchema = Schema.Literals(HairIds)
const HatSchema = Schema.Literals(HatIds)

export const PuppetMakerMessage = UiSchema.TaggedEnum({
  CompletedRollSeed: { seed: Schema.Number },
  ClickedBack: {},
  PickedStep: { step: StepSchema },
  PickedKind: { kind: KindSchema },
  PickedColor: { color: ColorSchema },
  PickedEyes: { eyes: EyesSchema },
  PickedMouth: { mouth: MouthSchema },
  PickedHair: { hair: HairSchema },
  PickedHat: { hat: HatSchema },
  ClickedNext: {},
  ClickedSurprise: {},
  ClickedShow: {},
  ClickedChange: {},
  TappedPuppet: {},
  CompletedWaitForTalk: { talks: Schema.Number },
  ClickedBow: {},
  SucceededSavePuppet: { droppedOldest: Schema.Boolean },
  FailedSavePuppet: {},
  ClickedAgain: {}
})
export type PuppetMakerMessage = typeof PuppetMakerMessage.Type

export const PuppetMakerEvents = UiSchema.TaggedEnum({
  RequestedBack: {}
})

export const PuppetSchema = Schema.Struct({
  kind: KindSchema,
  color: ColorSchema,
  eyes: Schema.NullOr(EyesSchema),
  mouth: Schema.NullOr(MouthSchema),
  hair: Schema.NullOr(HairSchema),
  hat: Schema.NullOr(HatSchema)
})

export const PuppetMakerModel = Schema.Struct({
  seed: Schema.Number,
  phase: Schema.Literals(["build", "show"]),
  step: StepSchema,
  puppet: PuppetSchema,
  talks: Schema.Number,
  talking: Schema.Boolean,
  finished: Schema.Boolean,
  notice: Schema.NullOr(Schema.String)
})
export type PuppetMakerModel = typeof PuppetMakerModel.Type

export const strings = (text: Text) => text.strings.games[Game]
