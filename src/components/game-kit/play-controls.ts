import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { button } from "../../styles/ui.ts"

const square =
  "inline-grid place-items-center size-12 border-3 border-ink rounded-2xl bg-card shadow-hard-2 transition-transform duration-120 active:translate-0.5 active:shadow-press motion-reduce:transition-none"

export const SquareButton = <M>(h: Html.H<M>, icon: IconName, label: string, message: M) =>
  h.button
    .class(square)
    .attrs({ type: "button", "aria-label": label, title: label })
    .on("click", message)
    .children(Icon(h, icon, "size-6"))

export const ChoiceRow = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  options: { readonly label: string; readonly children: C }
) =>
  h.div
    .class("flex flex-col items-center gap-3 self-stretch")
    .attr("role", "group")
    .attr("aria-label", options.label)
    .children(
      h.h2.class("m-0 font-display text-[1.45rem] leading-tight narrow:text-[1.25rem]").children(options.label),
      h.div.class("flex flex-wrap justify-center gap-3 self-stretch narrow:gap-2").children(options.children)
    )

export const ChoiceButton = <M>(
  h: Html.H<M>,
  options: { readonly key: string; readonly label: string; readonly pressed: boolean; readonly message: M }
) =>
  h.button
    .key(options.key)
    .class(
      button("plain", "gap-2"),
      "flex-col justify-center min-w-[116px] min-h-[104px] px-4 rounded-3xl text-[1.05rem] narrow:min-w-[76px] narrow:min-h-[76px] narrow:px-2 narrow:text-[0.85rem]",
      options.pressed && "bg-sun"
    )
    .attrs({ type: "button", "aria-pressed": String(options.pressed), "aria-label": options.label })
    .on("click", options.message)

export const Hint = <M>(h: Html.H<M>, text: string) =>
  h.p.class("m-0 max-w-[48ch] text-muted text-[1.15rem] text-balance narrow:text-[0.95rem]").children(text)

export const BigButton = <M>(
  h: Html.H<M>,
  options: {
    readonly icon: IconName
    readonly label: string
    readonly message: M
    readonly tone?: "plain" | "primary" | "done"
  }
) =>
  h.button
    .class(
      button(options.tone ?? "plain", "gap-2"),
      "min-h-14 px-4 text-[1.1rem] narrow:min-h-12 narrow:px-3 narrow:text-base"
    )
    .attr("type", "button")
    .on("click", options.message)
    .children(Icon(h, options.icon), options.label)
