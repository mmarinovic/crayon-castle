import type { Html } from "@effect/ui/html"
import type { Text } from "../../../i18n/text.ts"
import { MixingLabMessage } from "../mixing-lab-message.ts"
import type { KeptColor } from "../mixing-lab-message.ts"

export const KeptColors = (h: Html.H<MixingLabMessage>, kept: ReadonlyArray<KeptColor>, text: Text) =>
  kept.length > 0 &&
  h.div
    .key("kept")
    .class("flex flex-wrap justify-center gap-1.5")
    .attrs({ role: "group", "aria-label": text.strings.ui.mixKept })
    .children(
      kept.map((item, index) =>
        h.button
          .key(item.color)
          .class(
            "size-11 border-3 border-ink rounded-full shadow-hard-2 transition-transform duration-120 active:scale-90 motion-reduce:transition-none"
          )
          .style({ background: item.color })
          .attrs({ type: "button", "aria-label": text.strings.ui.mixTryAgain, title: text.strings.ui.mixTryAgain })
          .on("click", MixingLabMessage.PickedKept({ index }))
      )
    )
