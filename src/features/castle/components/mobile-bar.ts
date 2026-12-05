import logoUrl from "../../../../assets/logo.svg"
import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { IconName } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { AppRoute } from "../../../routes.ts"
import { NavMessage } from "../castle-nav-message.ts"
import { barShown, HideBarButton } from "./bar-toggle.ts"
import { RoomTones } from "./room-tones.ts"
import type { NavPlace } from "../castle-nav-message.ts"

const inRoom = (place: NavPlace | null) => place !== null && place !== "castle" && place !== "mine"

const item = "flex flex-1 flex-col items-center gap-1 min-w-0 py-1 text-[0.8rem] leading-tight"

const Item = (
  h: Html.H<NavMessage>,
  options: {
    readonly icon: IconName | "logo"
    readonly label: string
    readonly current: boolean
    readonly tile: string
    readonly message: NavMessage
  }
) =>
  h.button
    .class(item, options.current && "font-extrabold")
    .attrs({ type: "button", "aria-current": options.current ? "page" : "false" })
    .on("click", options.message)
    .children(
      options.icon === "logo"
        ? h.img
            .class("size-9", options.current && "rounded-xl outline-3 outline-offset-1 outline-pink")
            .attrs({ src: logoUrl, alt: "" })
        : h.span
            .class(
              "grid place-items-center size-9 border-2 border-ink rounded-xl",
              options.tile,
              options.current && "outline-3 outline-offset-1 outline-pink"
            )
            .children(Icon(h, options.icon, "size-6")),
      h.span.class("truncate max-w-full").children(options.label)
    )

export const MobileBar = (h: Html.H<NavMessage>, place: NavPlace | null, bar: boolean, text: Text) =>
  h.nav
    .class(
      "hidden small:flex fixed inset-x-0 bottom-0 z-10 items-center gap-1 px-(--gutter-left) h-(--bar-height) pb-[env(safe-area-inset-bottom,0px)] border-t-3 border-ink bg-card print:hidden",
      !bar && "playing:hidden"
    )
    .attr("aria-label", text.strings.ui.roomsLabel)
    .attr("data-bar", barShown(bar))
    .children(
      Item(h, {
        icon: "logo",
        label: text.strings.ui.castleLabel,
        current: place === "castle",
        tile: "",
        message: NavMessage.ClickedRoute({ route: AppRoute.Home() })
      }),
      h.span.class("flex flex-1 justify-center").children(
        h.button
          .class(
            "grid place-items-center size-16 border-3 border-ink rounded-3xl bg-sun shadow-hard-3 transition-transform duration-120 active:translate-[3px] active:shadow-press motion-reduce:transition-none",
            inRoom(place) && "outline-3 outline-offset-2 outline-pink"
          )
          .attrs({
            type: "button",
            "aria-label": text.strings.ui.browse,
            title: text.strings.ui.browse,
            "aria-current": inRoom(place) ? "page" : "false"
          })
          .on("click", NavMessage.OpenedSheet({ sheet: "browse" }))
          .children(Icon(h, "gate", "size-8"))
      ),
      Item(h, {
        icon: "heart",
        label: text.strings.rooms.mine.name,
        current: place === "mine",
        tile: RoomTones.mine.badge,
        message: NavMessage.ClickedRoute({ route: AppRoute.Room({ params: { room: "mine" } }) })
      }),
      Item(h, {
        icon: "settings",
        label: text.strings.ui.settings,
        current: false,
        tile: "bg-snow text-ink",
        message: NavMessage.OpenedSheet({ sheet: "settings" })
      }),
      HideBarButton(h, text)
    )
