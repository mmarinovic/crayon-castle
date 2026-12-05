import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { RoomIds } from "../../domain/castle.ts"
import { LanguageCode } from "../../domain/language.ts"
import { AppRoute } from "../../routes.ts"

export const NavSheet = Schema.Literals(["browse", "settings"])
export type NavSheet = typeof NavSheet.Type

export const NavPlace = Schema.Literals(["castle", ...RoomIds])
export type NavPlace = typeof NavPlace.Type

export const NavMessage = UiSchema.TaggedEnum({
  ClickedRoute: { route: AppRoute },
  OpenedSheet: { sheet: NavSheet },
  ClosedSheet: {},
  PickedLanguage: { language: LanguageCode },
  ToggledVoice: { voice: Schema.Boolean },
  ToggledBar: { bar: Schema.Boolean },
  ToggledSound: { sound: Schema.Boolean },
  PickedGrownUpAnswer: { answer: Schema.Number },
  ClickedInstall: {},
  ClickedClearAll: {},
  ClickedConfirmClearAll: {}
})
export type NavMessage = typeof NavMessage.Type

export const NavEvents = UiSchema.TaggedEnum({
  Opened: { route: AppRoute },
  RequestedLanguage: { language: LanguageCode },
  RequestedVoice: { voice: Schema.Boolean },
  RequestedBar: { bar: Schema.Boolean },
  RequestedSound: { sound: Schema.Boolean }
})
export type NavEvents = typeof NavEvents.Type
