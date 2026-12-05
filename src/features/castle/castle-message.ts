import { UiSchema } from "@effect/ui"
import { AppRoute } from "../../routes.ts"

export const CastleMessage = UiSchema.TaggedEnum({
  ClickedRoute: { route: AppRoute },
  OpenedLocal: {},
  ClosedLocal: {}
})
export type CastleMessage = typeof CastleMessage.Type

export const CastleEvents = UiSchema.TaggedEnum({
  Opened: { route: AppRoute }
})
export type CastleEvents = typeof CastleEvents.Type
