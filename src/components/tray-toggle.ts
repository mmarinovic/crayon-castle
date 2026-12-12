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
  "hidden tall:flex z-10 items-center justify-center gap-1 justify-self-start self-end ml-5 h-8 min-w-16 px-2 translate-y-[calc(100%-3px)] border-3 border-t-0 border-ink rounded-b-2xl bg-card cursor-pointer select-none folded:ml-0 folded:self-start folded:translate-y-0 folded:h-11 folded:px-3 folded:border-t-3 folded:rounded-2xl folded:shadow-hard-3 active:scale-95 motion-reduce:transition-none"

export const TrayTab = <M>(h: Html.H<M>, area: string) =>
  h.label
    .class(area, tab)
    .attrs({ for: TrayToggleId, "aria-hidden": "true" })
    .children(
      Icon(h, "palette", "size-5 folded:size-6"),
      Icon(h, "chevronDown", "size-5 folded:hidden"),
      Icon(h, "chevronUp", "hidden size-6 folded:block")
    )
