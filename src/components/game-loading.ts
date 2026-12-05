import type { Html } from "@effect/ui/html"
import type { Text } from "../i18n/text.ts"

export const GameLoading = <M>(h: Html.H<M>, failed: boolean, text: Text) =>
  h.div.class("grid place-items-center min-h-dvh p-6").children(
    h.p
      .class(
        "m-0 px-[18px] py-3 border-3 border-ink rounded-2xl bg-card font-display text-[1.25rem] text-center transition-opacity duration-300 delay-300 starting:opacity-0 motion-reduce:transition-none"
      )
      .attrs(failed ? { role: "alert" } : { role: "status" })
      .children(failed ? text.strings.ui.gameLoadFailed : text.strings.ui.gameLoading)
  )
