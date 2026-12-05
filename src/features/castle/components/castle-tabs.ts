import logoUrl from "../../../../assets/logo.svg"
import type { Html } from "@effect/ui/html"
import { Rooms } from "../../../catalog/castle.ts"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppRoute } from "../../../routes.ts"
import { NavMessage } from "../castle-nav-message.ts"
import { barShown, HideBarButton } from "./bar-toggle.ts"
import type { NavPlace } from "../castle-nav-message.ts"
import { RoomTones } from "./room-tones.ts"

const Tab = (
  h: Html.H<NavMessage>,
  options: {
    key: string
    icon: IconName | "logo"
    label: string
    current: boolean
    tone: string
    tile: string
    message: NavMessage
  }
) =>
  h.button
    .key(options.key)
    .class(
      "flex flex-1 flex-col items-center gap-0.5 min-w-0 max-w-28 py-1 rounded-2xl text-[0.8rem] leading-tight",
      options.current ? `border-3 border-ink ${options.tone}` : "border-3 border-transparent"
    )
    .attrs({ type: "button", "aria-current": options.current ? "page" : "false" })
    .on("click", options.message)
    .children(
      options.icon === "logo"
        ? h.img.class("size-9").attrs({ src: logoUrl, alt: "" })
        : h.span
            .class("grid place-items-center size-9 border-2 border-ink rounded-xl", options.tile)
            .children(Icon(h, options.icon, "size-6")),
      h.span.class("truncate max-w-full").children(options.label)
    )

export const CastleTabs = (h: Html.H<NavMessage>, place: NavPlace | null, bar: boolean, text: Text) =>
  h.nav
    .class(
      "fixed inset-x-0 bottom-0 z-10 flex small:hidden justify-center gap-1 px-(--gutter-left) h-(--bar-height) pb-[env(safe-area-inset-bottom,0px)] items-center border-t-3 border-ink bg-card print:hidden",
      !bar && "playing:hidden"
    )
    .attr("aria-label", text.strings.ui.roomsLabel)
    .attr("data-bar", barShown(bar))
    .children(
      Tab(h, {
        key: "castle",
        icon: "logo",
        label: text.strings.ui.castleLabel,
        current: place === "castle",
        tone: "bg-butter",
        tile: "",
        message: NavMessage.ClickedRoute({ route: AppRoute.Home() })
      }),
      Rooms.map((candidate) =>
        Tab(h, {
          key: candidate.id,
          icon: candidate.icon,
          label: text.strings.rooms[candidate.id].name,
          current: candidate.id === place,
          tone: RoomTones[candidate.id].card,
          tile: RoomTones[candidate.id].badge,
          message: NavMessage.ClickedRoute({ route: AppRoute.Room({ params: { room: candidate.id } }) })
        })
      ),
      Tab(h, {
        key: "settings",
        icon: "settings",
        label: text.strings.ui.settings,
        current: false,
        tone: "",
        tile: "bg-snow text-ink",
        message: NavMessage.OpenedSheet({ sheet: "settings" })
      }),
      HideBarButton(h, text)
    )
