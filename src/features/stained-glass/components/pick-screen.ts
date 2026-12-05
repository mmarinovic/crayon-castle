import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import type { Text } from "../../../i18n/text.ts"
import type { StainedGlassMessage } from "../stained-glass-message.ts"
import { WindowPicker } from "./window-picker.ts"

export const PickScreen = <R>(
  h: Html.H<StainedGlassMessage>,
  header: View.Input<StainedGlassMessage, R>,
  text: Text
) => {
  const strings = text.strings.games["stained-glass"]
  return h.main
    .class(
      "flex flex-col gap-5 min-h-dvh max-w-[1100px] mx-auto pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pl-(--gutter-left) pr-(--gutter-right) compact:gap-3.5"
    )
    .children(
      header,
      h.div
        .class("flex flex-col items-center gap-1 text-center")
        .children(
          h.h2
            .class("m-0 font-display text-[clamp(1.4rem,3.4vw,2rem)] leading-tight text-balance")
            .children(strings.pickTitle),
          h.p.class("m-0 text-muted text-[1.05rem] text-balance").children(strings.intro)
        ),
      WindowPicker(h, text)
    )
}
