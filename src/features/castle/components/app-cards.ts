import type { Html } from "@effect/ui/html"
import { appsIn } from "../../../catalog/castle.ts"
import type { CastleApp } from "../../../catalog/castle.ts"
import { Icon } from "../../../components/icon.ts"
import type { RoomId } from "../../../domain/castle.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { CastleMessage } from "../castle-message.ts"
import { roomBadge, RoomTones } from "./room-tones.ts"

const cardBase = "relative flex flex-col gap-2.5 p-4 border-3 border-ink rounded-4xl text-left"

const AppCard = (h: Html.H<CastleMessage>, app: CastleApp, text: Text) => {
  const strings = text.strings.apps[app.id]
  const content = [
    h.span.class(roomBadge, "size-16", RoomTones[app.room].badge).children(Icon(h, app.icon, "size-9")),
    h.span.class(ui.cardName).children(strings.name),
    h.span.class("px-1 text-muted leading-snug").children(strings.hint)
  ]
  return h.button
    .key(app.id)
    .class(
      cardBase,
      "bg-card shadow-hard-5 transition-transform duration-150 hover:-rotate-[1.2deg] hover:-translate-y-0.5 active:rotate-0 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none"
    )
    .attr("type", "button")
    .on("click", CastleMessage.ClickedRoute({ route: app.route }))
    .children(content)
}

export const AppCards = (h: Html.H<CastleMessage>, room: RoomId, text: Text) => {
  const apps = appsIn(room)
  return h.div.class(ui.grid).children(apps.map((app) => AppCard(h, app, text)))
}
