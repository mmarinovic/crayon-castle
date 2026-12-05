import { UiSchema, View } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Schema } from "effect"
import { AppConfig } from "../config.ts"

const OrientedMessage = UiSchema.TaggedEnum({ ChangedOrientation: { tall: Schema.Boolean } })

const Oriented = Html.component({
  name: "Oriented",
  model: Schema.NullOr(Schema.Boolean),
  message: OrientedMessage,
  slots: ["wide", "tall"]
}).make({
  init: () => null,
  update: { ChangedOrientation: (_, { tall }) => tall },
  subscriptions: () => [
    HtmlSubscription.onMediaQuery(AppConfig.tallMedia, (tall) => OrientedMessage.ChangedOrientation({ tall }))
  ],
  view: (h, tall) => h.div.class("contents").children(tall !== true && h.slots.wide, tall !== false && h.slots.tall)
})

export const OrientedLayout = <M, R>(h: Html.H<M>, wide: View.Content<M, R>, tall: View.Content<M, R>) =>
  Oriented(h, { slots: { wide: View.toNode(wide), tall: View.toNode(tall) } })
