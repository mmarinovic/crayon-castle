import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"

export interface LanguageSwitchOptions<M> {
  readonly label: string
  readonly home: string
  readonly other: string
  readonly second: boolean
  readonly pick: (second: boolean) => M
}

const choice =
  "flex-1 min-w-0 min-h-12 px-3 rounded-full font-display text-[1.05rem] truncate transition-transform duration-120 active:scale-95 motion-reduce:transition-none aria-pressed:bg-sun aria-pressed:shadow-hard-2 tall:min-h-11 tall:text-[0.98rem]"

export const LanguageSwitch = <M>(h: Html.H<M>, options: LanguageSwitchOptions<M>) =>
  h.div.class("flex flex-col gap-1.5").children(
    h.span
      .class("flex items-center gap-1.5 text-muted font-display text-[0.85rem] tracking-[0.06em] uppercase")
      .children(Icon(h, "translate", "size-4 flex-none"), h.span.children(options.label)),
    h.div
      .class("flex gap-1 p-1 border-3 border-ink rounded-full bg-card")
      .attrs({ role: "group", "aria-label": options.label })
      .children(
        h.button
          .key("home")
          .class(choice)
          .attrs({ type: "button", "aria-pressed": String(!options.second) })
          .on("click", options.pick(false))
          .children(options.home),
        h.button
          .key("other")
          .class(choice)
          .attrs({ type: "button", "aria-pressed": String(options.second) })
          .on("click", options.pick(true))
          .children(options.other)
      )
  )
