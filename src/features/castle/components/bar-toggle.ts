import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { NavMessage } from "../castle-nav-message.ts"

export const barShown = (bar: boolean) => (bar ? "shown" : undefined)

const hideLooks = {
  round:
    "hidden playing:grid place-items-center flex-none self-center size-11 border-3 border-ink rounded-full bg-card shadow-hard-2 active:translate-0.5 active:shadow-none",
  tab: "hidden playing:grid place-items-center absolute bottom-full right-(--gutter-right) w-16 h-8 border-3 border-b-0 border-ink rounded-t-2xl bg-card"
} as const

export const HideBarButton = (h: Html.H<NavMessage>, text: Text, look: keyof typeof hideLooks = "round") =>
  h.button
    .class(hideLooks[look])
    .attrs({ type: "button", "aria-label": text.strings.ui.hideBar, title: text.strings.ui.hideBar })
    .on("click", NavMessage.ToggledBar({ bar: false }))
    .children(Icon(h, "chevronDown", "size-6"))

export const ShowBarHandle = (h: Html.H<NavMessage>, text: Text) =>
  h.div
    .attr("data-bar", "hidden")
    .class(
      "hidden playing:flex fixed inset-x-0 bottom-0 z-10 justify-center items-end h-(--bar-handle) pb-[env(safe-area-inset-bottom,0px)] pointer-events-none print:hidden"
    )
    .children(
      h.button
        .class(
          "pointer-events-auto flex items-center justify-center gap-1.5 w-28 h-9 border-3 border-b-0 border-ink rounded-t-2xl bg-card text-[0.85rem] font-display"
        )
        .attrs({ type: "button", "aria-label": text.strings.ui.showBar, title: text.strings.ui.showBar })
        .on("click", NavMessage.ToggledBar({ bar: true }))
        .children(Icon(h, "chevronUp", "size-6"))
    )
