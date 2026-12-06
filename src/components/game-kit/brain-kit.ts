import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { button } from "../../styles/ui.ts"

export const Bubble = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly key: string; readonly tone: string; readonly icon: IconName; readonly children: C }
) =>
  h.p
    .key(options.key)
    .class(
      "m-0 flex items-center gap-2.5 min-h-14 px-3 py-2 border-3 border-ink rounded-3xl font-display text-[1.1rem] leading-tight text-balance motion-safe:animate-swirl tall:min-h-11 tall:py-1 tall:text-[0.98rem]",
      options.tone
    )
    .attr("role", "status")
    .children(
      h.span
        .class("grid place-items-center flex-none size-9 rounded-full border-2 border-ink bg-card tall:size-8")
        .children(Icon(h, options.icon, "size-5")),
      h.span.class("min-w-0").children(options.children)
    )

export const PanelButton = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: M
    readonly tone?: "plain" | "primary" | "done"
    readonly glow?: boolean
    readonly disabled?: boolean
    readonly big?: boolean
    readonly iconOnlyWhenTall?: boolean
    readonly wide?: boolean
    readonly iconOnly?: boolean
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "justify-center min-h-14 px-3 text-[1.02rem] disabled:opacity-40 tall:min-h-13 tall:px-2 tall:text-[0.95rem]",
      options.big === true
        ? "flex-[2] basis-[140px] font-display text-[1.35rem] tall:text-[1.2rem]"
        : "flex-1 basis-[100px]",
      "min-w-0",
      options.wide === true && "col-span-2",
      options.iconOnlyWhenTall === true && "tall:flex-none tall:basis-auto tall:w-14 tall:px-0",
      options.glow === true && "outline-4 outline-offset-2 outline-sun motion-safe:animate-nudge"
    )
    .attrs({ type: "button", "aria-label": options.label })
    .disabled(options.disabled === true)
    .on("click", options.message)
    .children(
      Icon(h, options.icon, options.big === true ? "size-7 flex-none" : "size-6 flex-none"),
      h.span
        .class("truncate", options.iconOnlyWhenTall === true && "tall:sr-only", options.iconOnly === true && "sr-only")
        .children(options.label)
    )
