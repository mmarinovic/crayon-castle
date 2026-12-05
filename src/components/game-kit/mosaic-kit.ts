import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"
import { ui } from "../../styles/ui.ts"

export const MosaicTip = <M>(
  h: Html.H<M>,
  options: { readonly icon: IconName; readonly text: string; readonly tone?: string }
) =>
  h.p
    .class(
      "m-0 inline-flex items-center gap-2 max-w-full px-3 py-1.5 border-2 border-ink rounded-2xl text-[0.92rem] leading-snug text-left text-balance compact:text-[0.82rem]",
      options.tone ?? "bg-butter"
    )
    .children(Icon(h, options.icon, "flex-none size-5"), h.span.class("min-w-0").children(options.text))

export const PlayCircle = <M>(h: Html.H<M>, options: { readonly label: string; readonly message: M }) =>
  h.button
    .class(
      ui.press,
      "grid place-items-center size-28 border-4 border-ink rounded-full bg-sun shadow-hard-5 motion-safe:animate-[bounce_1.4s_ease-in-out_infinite] compact:size-24"
    )
    .attrs({ type: "button", "aria-label": options.label })
    .on("click", options.message)
    .children(Icon(h, "play", "size-14 translate-x-1 compact:size-12"))

export const Overlay = <M, C extends View.Children<M>>(h: Html.H<M>, options: { readonly children: C }) =>
  h.div
    .class("absolute inset-0 z-20 grid place-items-center p-3 bg-ink/25 rounded-5xl overflow-y-auto")
    .children(
      h.div
        .class(
          `flex flex-col items-center gap-3 w-[min(440px,100%)] p-5 ${ui.popup} motion-safe:animate-swirl compact:p-4 compact:gap-2.5`
        )
        .attr("role", "status")
        .children(options.children)
    )

export const CardTitle = <M>(h: Html.H<M>, text: string) =>
  h.p
    .class("m-0 font-display text-[1.6rem] leading-tight text-center text-balance compact:text-[1.3rem]")
    .children(text)

export const ActionRow = <M, C extends View.Children<M>>(h: Html.H<M>, options: { readonly children: C }) =>
  h.div.class("flex flex-wrap justify-center gap-2.5 w-full compact:gap-2").children(options.children)

export const Badge = <M>(
  h: Html.H<M>,
  options: { readonly icon: IconName; readonly text: string; readonly tone: string }
) =>
  h.span
    .class(
      "inline-flex items-center gap-1.5 px-3 py-1 border-3 border-ink rounded-full font-display text-[1.1rem] leading-none motion-safe:animate-bounce",
      options.tone
    )
    .children(Icon(h, options.icon, "size-5"), options.text)
