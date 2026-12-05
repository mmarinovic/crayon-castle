import type { Html } from "@effect/ui/html"
import { appsIn, Rooms } from "../../../catalog/castle.ts"
import { Icon } from "../../../components/icon.ts"
import { plural } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppRoute } from "../../../routes.ts"
import { CastleMessage } from "../castle-message.ts"
import { roomBadge, RoomTones } from "./room-tones.ts"

export const RoomCards = (h: Html.H<CastleMessage>, text: Text) =>
  h.nav
    .class("grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[22px] small:grid-cols-1 small:gap-4")
    .attr("aria-label", text.strings.ui.roomsLabel)
    .children(
      Rooms.map((room) => {
        const apps = appsIn(room.id)
        const tone = RoomTones[room.id]
        const name = text.strings.rooms[room.id].name
        return h.button
          .key(room.id)
          .class(
            "flex flex-col gap-3 p-5 border-3 border-ink rounded-5xl shadow-hard-5 text-left transition-transform duration-150 hover:-rotate-[1deg] hover:-translate-y-0.5 active:rotate-0 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none small:p-4",
            tone.card
          )
          .attrs({ type: "button", "aria-label": name })
          .on("click", CastleMessage.ClickedRoute({ route: AppRoute.Room({ params: { room: room.id } }) }))
          .children(
            h.span
              .class("flex items-center gap-4")
              .children(
                h.span
                  .class(roomBadge, "size-18 small:size-16 shadow-hard-3", tone.badge)
                  .children(Icon(h, room.icon, "size-10")),
                h.span.class("font-display text-[1.9rem] small:text-[1.6rem] leading-[1.05]").children(name)
              ),
            h.span.class("text-muted leading-snug").children(text.strings.rooms[room.id].hint),
            h.span
              .class(
                "self-start mt-auto px-3 py-1 border-2 border-ink rounded-full bg-card font-display text-[0.95rem] whitespace-nowrap"
              )
              .children(plural(text, text.strings.ui.appCount, apps.length))
          )
      })
    )
