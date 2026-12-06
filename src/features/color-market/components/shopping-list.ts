import type { Html } from "@effect/ui/html"
import { SpeakButton } from "../../../components/speak-button.ts"
import { MarketDecor, marketHex } from "../../../constants/color-market.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { currentAsk, isOrderDone, leftFor } from "../../../engine/color-market.ts"
import type { MarketRound } from "../../../engine/color-market.ts"
import type { Text } from "../../../i18n/text.ts"
import type { ColorMarketMessage, ColorMarketModel } from "../color-market-message.ts"
import { Swatch } from "./market-art.ts"
import { askLine, colorName } from "./market-words.ts"

export const ShoppingList = (
  h: Html.H<ColorMarketMessage>,
  model: ColorMarketModel,
  round: MarketRound,
  preferences: Preferences,
  text: Text
) => {
  const strings = text.strings.games["color-market"]
  const ask = currentAsk(round, model.taken)
  const done = isOrderDone(round, model.taken)
  return h.section
    .class(
      "relative flex flex-col items-stretch gap-3 p-3 pt-5 border-4 border-ink rounded-3xl shadow-hard-3 -rotate-1 tall:flex-row tall:items-center tall:gap-2 tall:p-2 tall:pt-3 tall:rotate-0",
      done && "motion-safe:animate-swirl"
    )
    .style({
      background: `repeating-linear-gradient(${MarketDecor.paper} 0 30px, #E6EEFF 30px 32px)`
    })
    .attrs({ "aria-label": strings.list, "aria-live": "polite" })
    .children(
      h.span
        .class("absolute -top-2.5 left-1/2 -ml-2.5 size-5 border-3 border-ink rounded-full")
        .style({ background: MarketDecor.pin })
        .attr("aria-hidden", "true"),
      h.ul
        .class("m-0 p-0 list-none flex flex-col gap-3 tall:flex-row tall:flex-1 tall:justify-center tall:gap-4")
        .children(
          round.orders.map((order) => {
            const left = leftFor(round, model.taken, order.color)
            const got = order.count - left
            const current = order.color === ask
            return h.li
              .key(order.color)
              .class(
                "flex items-center gap-2.5 rounded-2xl p-1 transition-transform duration-300 tall:flex-col tall:gap-1.5",
                current && !done && "scale-105"
              )
              .attrs({ "aria-label": colorName(text, order.color), "data-color": order.color })
              .children(
                Swatch(h, order.color, current ? "size-16 compact:size-13" : "size-13 compact:size-11", left === 0),
                h.span.class("flex flex-col gap-1 min-w-0 tall:items-center").children(
                  h.span
                    .class(
                      "font-display text-[1.05rem] leading-tight text-balance first-letter:uppercase tall:text-center compact:text-[0.92rem]"
                    )
                    .attr("aria-hidden", "true")
                    .children(colorName(text, order.color)),
                  h.span
                    .class("flex flex-wrap gap-1 tall:justify-center")
                    .attr("aria-hidden", "true")
                    .children(
                      Array.from({ length: order.count }, (_, index) =>
                        h.span
                          .key(`slot-${index}-${index < got ? "got" : "open"}`)
                          .class(
                            "size-5 border-3 border-ink rounded-full compact:size-4",
                            index < got ? "motion-safe:animate-swirl" : "bg-card border-dashed"
                          )
                          .style(index < got ? { background: marketHex(order.color) } : {})
                      )
                    )
                )
              )
          })
        ),
      h.div
        .class("flex justify-center")
        .children(
          SpeakButton(h, { text: askLine(text, round, model.taken) ?? strings.intro, preferences, key: "list" })
        )
    )
}
