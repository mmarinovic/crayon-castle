import type { Html } from "@effect/ui/html"
import { Pigments } from "../../../constants/palette.ts"
import type { Drops, NextStep } from "../../../engine/mix.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { MixingLabMessage } from "../mixing-lab-message.ts"

export interface PaintBottlesOptions {
  readonly drops: Drops
  readonly hint: NextStep | null
  readonly locked: boolean
  readonly full: boolean
}

export const PaintBottles = (h: Html.H<MixingLabMessage>, options: PaintBottlesOptions, text: Text) =>
  h.div
    .class("grid grid-cols-5 gap-2.5 px-1 pt-2 tall:gap-2 tall:max-w-[400px] tall:w-full tall:mx-auto")
    .attrs({ role: "group", "aria-label": text.strings.ui.mixPot })
    .children(
      Pigments.map((pigment) => {
        const count = options.drops[pigment.id]
        const hinted = options.hint === pigment.id
        return h.button
          .key(pigment.id)
          .class(
            "relative w-full min-w-11 aspect-square rounded-full border-3 border-ink shadow-hard-3 transition-transform duration-120 active:translate-[3px] active:shadow-press disabled:opacity-50 motion-reduce:transition-none",
            hinted && "outline-4 outline-offset-4 outline-sun motion-safe:animate-bounce"
          )
          .style({ background: pigment.color })
          .attrs({
            type: "button",
            "aria-label": fill(text.strings.ui.addPaint, { paint: text.strings.paints[pigment.id] }),
            title: text.strings.paints[pigment.id]
          })
          .disabled(options.locked || options.full)
          .on("click", MixingLabMessage.AddedDrop({ pigment: pigment.id }))
          .children(
            count > 0 &&
              h.span
                .class(
                  "absolute -top-2 -right-2 grid place-items-center min-w-7 h-7 px-1 border-2 border-ink rounded-full bg-card text-ink text-[0.9rem]"
                )
                .attr("aria-hidden", "true")
                .children(String(count))
          )
      })
    )
