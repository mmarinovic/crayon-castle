import type { Html } from "@effect/ui/html"
import { Icon } from "../../../components/icon.ts"
import { AppConfig } from "../../../config.ts"
import { MarketDecor } from "../../../constants/color-market.ts"
import { shelfGrid } from "../../../engine/color-market.ts"
import type { MarketRound } from "../../../engine/color-market.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ColorMarketMessage } from "../color-market-message.ts"
import type { ColorMarketModel } from "../color-market-message.ts"
import { ItemArt, ShelfItem } from "./market-art.ts"

export const Shelf = (h: Html.H<ColorMarketMessage>, model: ColorMarketModel, round: MarketRound, text: Text) => {
  const strings = text.strings.games["color-market"]
  const grid = shelfGrid(round.shelf.length, AppConfig.colorMarket.shelf)
  const playing = !model.between && !model.finished
  return h.div
    .class(
      "relative flex-1 min-h-0 min-w-0 grid gap-x-2 px-2 grid-cols-[repeat(var(--cw),minmax(0,1fr))] grid-rows-[repeat(var(--rw),minmax(0,1fr))] tall:grid-cols-[repeat(var(--ct),minmax(0,1fr))] tall:grid-rows-[repeat(var(--rt),minmax(0,1fr))] [@media(max-aspect-ratio:5/4)_and_(max-height:720px)]:grid-cols-[repeat(var(--cw),minmax(0,1fr))] [@media(max-aspect-ratio:5/4)_and_(max-height:720px)]:grid-rows-[repeat(var(--rw),minmax(0,1fr))]"
    )
    .style({
      "--cw": String(grid.wide.columns),
      "--rw": String(grid.wide.rows),
      "--rt": String(grid.tall.rows),
      "--ct": String(grid.tall.columns),
      background: `linear-gradient(transparent calc(100% - 16px), ${MarketDecor.wood} calc(100% - 16px), ${MarketDecor.wood} calc(100% - 5px), ${MarketDecor.woodDark} calc(100% - 5px)) 0 0 / 100% calc(100% / var(--rows))`
    })
    .class(
      "[--rows:var(--rw)] tall:[--rows:var(--rt)] [@media(max-aspect-ratio:5/4)_and_(max-height:720px)]:[--rows:var(--rw)]"
    )
    .attrs({ role: "group", "aria-label": strings.shelf })
    .children(
      round.shelf.map((item, index) =>
        ShelfItem(h, {
          key: `item-${model.seed}-${index}`,
          shape: item.shape,
          color: item.color,
          label: fill(strings.item, { number: index + 1 }),
          taken: model.taken.includes(index),
          hint: model.hint === index,
          wrong: model.wrong === index,
          wiggles: model.wiggles,
          message: playing ? ColorMarketMessage.ClickedItem({ index }) : null
        })
      )
    )
}

export const Basket = (
  h: Html.H<ColorMarketMessage>,
  round: MarketRound,
  taken: ReadonlyArray<number>,
  between: boolean,
  label: string
) =>
  h.div
    .class(
      "relative flex items-end justify-center h-[92px] pt-5 compact:h-[74px] compact:pt-4 [@media(max-aspect-ratio:5/4)_and_(max-height:720px)]:h-16"
    )
    .attrs({ role: "img", "aria-label": label })
    .children(
      h.div
        .key(`basket-${between ? "full" : "open"}`)
        .class(
          "relative flex flex-wrap-reverse items-end justify-center content-start w-full max-w-[340px] h-full px-3 pb-2 border-4 border-ink rounded-b-5xl rounded-t-[10px] shadow-hard-3",
          between && "motion-safe:animate-[swirl_0.6s_ease-out]"
        )
        .style({
          background: `repeating-linear-gradient(45deg, ${MarketDecor.basket} 0 10px, ${MarketDecor.basketDark} 10px 13px)`
        })
        .children(
          h.span
            .class(
              "absolute -top-5 left-[14%] right-[14%] h-8 border-[5px] border-b-0 border-ink rounded-t-full compact:-top-4 compact:h-6"
            )
            .attr("aria-hidden", "true"),
          ...taken.map((index) => {
            const item = round.shelf[index]
            return item === undefined
              ? null
              : h.span
                  .key(`in-${index}`)
                  .class(
                    "-mx-1 size-14 translate-y-0 opacity-100 starting:-translate-y-48 starting:opacity-0 transition-[translate,opacity] duration-500 ease-out motion-reduce:transition-none compact:size-11"
                  )
                  .children(ItemArt(h, item.shape, item.color))
          }),
          between &&
            h.span
              .class(
                "absolute -top-9 -right-3 grid place-items-center size-14 border-4 border-ink rounded-full bg-sun shadow-hard-2 motion-safe:animate-bounce compact:size-12"
              )
              .attr("aria-hidden", "true")
              .children(Icon(h, "sparkle", "size-8"))
        )
    )
