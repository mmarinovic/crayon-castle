import type { Html } from "@effect/ui/html"
import { Icon } from "./icon.ts"

export const TrayToggleId = "tray-toggle"

export const TrayToggle = <M>(
  h: Html.H<M>,
  options: { readonly shown: boolean; readonly label: string; readonly message: M }
) =>
  h.input
    .class("sr-only")
    .attrs({ id: TrayToggleId, type: "checkbox", "aria-label": options.label, title: options.label })
    .attr("checked", options.shown ? undefined : "")
    .on("change", options.message)

const tab =
  "hidden tall:grid place-items-center flex-none size-11 border-3 border-ink rounded-2xl bg-sun shadow-hard-3 cursor-pointer select-none active:scale-95 motion-reduce:transition-none"

export const TrayTab = <M>(h: Html.H<M>) =>
  h.label
    .class(tab)
    .attrs({ for: TrayToggleId, "aria-hidden": "true" })
    .children(Icon(h, "chevronDown", "size-6 folded:hidden"), Icon(h, "chevronUp", "hidden size-6 folded:block"))
