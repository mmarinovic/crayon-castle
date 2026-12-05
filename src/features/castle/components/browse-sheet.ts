import type { Html } from "@effect/ui/html"
import { appsIn, Rooms } from "../../../catalog/castle.ts"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppRoute } from "../../../routes.ts"
import { NavMessage } from "../castle-nav-message.ts"
import type { NavPlace } from "../castle-nav-message.ts"
import type { CastleAppId } from "../../../domain/castle.ts"
import { roomBadge, RoomTones } from "./room-tones.ts"
import { Sheet } from "./sheet.ts"

const appRow =
  "flex items-center gap-2.5 min-h-12 px-2.5 py-1.5 border-3 rounded-2xl text-left text-[0.95rem] leading-tight"

export interface BrowseSheetOptions {
  readonly open: boolean
  readonly place: NavPlace | null
  readonly app: CastleAppId | null
}

const roomsFrom = (place: NavPlace | null) => [
  ...Rooms.filter((room) => room.id === place),
  ...Rooms.filter((room) => room.id !== place)
]

export const BrowseSheet = (h: Html.H<NavMessage>, options: BrowseSheetOptions, text: Text) =>
  Sheet(
    h,
    {
      key: "sheet-browse",
      open: options.open,
      title: text.strings.ui.browseTitle,
      onOpen: NavMessage.OpenedSheet({ sheet: "browse" }),
      onClose: NavMessage.ClosedSheet()
    },
    text,
    roomsFrom(options.place).map((room) =>
      h.section
        .key(room.id)
        .class("flex flex-col gap-2.5 p-3.5 border-3 border-ink rounded-4xl", RoomTones[room.id].card)
        .children(
          h.button
            .class("flex items-center gap-3 text-left")
            .attr("type", "button")
            .on("click", NavMessage.ClickedRoute({ route: AppRoute.Room({ params: { room: room.id } }) }))
            .children(
              h.span.class(roomBadge, "size-12", RoomTones[room.id].badge).children(Icon(h, room.icon, "size-7")),
              h.span.class("mr-auto font-display text-[1.4rem]").children(text.strings.rooms[room.id].name),
              Icon(h, "back", "size-6 rotate-180")
            ),
          h.div.class("grid grid-cols-2 gap-2").children(
            appsIn(room.id).map((app) =>
              h.button
                .key(app.id)
                .class(
                  appRow,
                  "border-ink shadow-hard-2 active:translate-0.5 active:shadow-none",
                  app.id === options.app ? "bg-sun" : "bg-card"
                )
                .attrs({ type: "button", "aria-current": app.id === options.app ? "page" : "false" })
                .on("click", NavMessage.ClickedRoute({ route: app.route }))
                .children(Icon(h, app.icon, "size-5 flex-none"), text.strings.apps[app.id].name)
            )
          )
        )
    )
  )
