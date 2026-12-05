import type { Html } from "@effect/ui/html"
import { button, ui } from "../../styles/ui.ts"
import { Icon } from "../icon.ts"
import type { IconName } from "../icon.ts"

export interface PromptBarOptions<M> {
  readonly said: string
  readonly turned?: string | undefined
  readonly speak: { readonly label: string; readonly message: M } | null
}

export const PromptBar = <M>(h: Html.H<M>, options: PromptBarOptions<M>) =>
  h.div
    .key(`prompt-${options.said}`)
    .class(
      "flex items-center gap-2 min-h-12 pl-3 pr-1 py-1 border-2 border-ink rounded-2xl bg-butter compact:pl-2 compact:gap-1.5"
    )
    .children(
      options.turned !== undefined && Icon(h, "spinRight", "flex-none size-5"),
      h.p
        .class("m-0 flex-1 min-w-0 text-[1rem] leading-snug compact:text-[0.86rem]")
        .attr("aria-live", "polite")
        .children(options.said, options.turned !== undefined && h.span.class("sr-only").children(` ${options.turned}`)),
      options.speak !== null &&
        h.button
          .class(
            ui.press,
            "grid place-items-center flex-none size-12 border-3 border-ink rounded-full bg-card shadow-hard-2"
          )
          .attrs({ type: "button", "aria-label": options.speak.label, title: options.speak.label })
          .on("click", options.speak.message)
          .children(Icon(h, "soundOn", "size-6"))
    )

interface SessionAction<M> {
  readonly icon: IconName
  readonly label: string
  readonly message: M
}

export interface ReadyCardOptions<M> {
  readonly backdrop: string
  readonly width: string
  readonly play: SessionAction<M>
  readonly other: SessionAction<M>
  readonly together: string
}

export const ReadyCard = <M>(h: Html.H<M>, options: ReadyCardOptions<M>) =>
  h.div.class("absolute inset-0 grid place-items-center", options.backdrop).children(
    h.div
      .class(
        `flex flex-col items-center gap-3 p-5 ${ui.popup} motion-safe:animate-swirl compact:p-4 compact:gap-2.5`,
        options.width
      )
      .children(
        h.button
          .class(
            ui.press,
            "grid place-items-center size-28 border-4 border-ink rounded-full bg-sun shadow-hard-5 motion-safe:animate-[bounce_1.4s_ease-in-out_infinite] compact:size-24"
          )
          .attrs({ type: "button", "aria-label": options.play.label })
          .on("click", options.play.message)
          .children(Icon(h, options.play.icon, "size-14 compact:size-12")),
        h.p.class("m-0 font-display text-[1.6rem] leading-none compact:text-[1.35rem]").children(options.play.label),
        h.button
          .class(button("plain", "gap-2"), "min-h-14 px-4 text-[1.05rem] compact:min-h-12")
          .attrs({ type: "button" })
          .on("click", options.other.message)
          .children(Icon(h, options.other.icon), options.other.label),
        h.p
          .class(
            "m-0 inline-flex items-start gap-2 px-3 py-1.5 border-2 border-ink rounded-2xl bg-leaf text-[0.92rem] text-balance compact:text-[0.82rem]"
          )
          .children(Icon(h, "person", "flex-none size-5"), options.together)
      )
  )
