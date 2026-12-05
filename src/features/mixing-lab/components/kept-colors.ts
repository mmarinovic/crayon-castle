import type { Html } from "@effect/ui/html"
import { Pigments } from "../../../constants/palette.ts"
import type { Text } from "../../../i18n/text.ts"
import { MixingLabMessage } from "../mixing-lab-message.ts"
import type { KeptColor } from "../mixing-lab-message.ts"
import { ui } from "../../../styles/ui.ts"

const Recipe = (h: Html.H<MixingLabMessage>, kept: KeptColor) =>
  h.span
    .class("flex flex-wrap justify-center gap-1 max-w-24")
    .attr("aria-hidden", "true")
    .children(
      Pigments.flatMap((pigment) =>
        Array.from({ length: kept.drops[pigment.id] }, (_, index) =>
          h.span
            .key(`${pigment.id}-${index}`)
            .class("size-3.5 border-2 border-ink rounded-full")
            .style({ background: pigment.color })
        )
      )
    )

export const KeptColors = (h: Html.H<MixingLabMessage>, kept: ReadonlyArray<KeptColor>, text: Text) =>
  kept.length > 0 &&
  h.section.class("flex flex-col gap-3").children(
    h.h2.class("m-0 font-display text-[1.4rem]").children(text.strings.ui.mixKept),
    h.div.class("flex flex-wrap gap-3").children(
      kept.map((item, index) =>
        h.button
          .key(item.color)
          .class(
            `flex flex-col items-center gap-2 p-2.5 ${ui.tile} transition-transform duration-120 active:translate-[3px] active:shadow-press motion-reduce:transition-none`
          )
          .attrs({ type: "button", "aria-label": text.strings.ui.mixTryAgain })
          .on("click", MixingLabMessage.PickedKept({ index }))
          .children(
            h.span.class("size-14 border-3 border-ink rounded-full").style({ background: item.color }),
            Recipe(h, item)
          )
      )
    )
  )
