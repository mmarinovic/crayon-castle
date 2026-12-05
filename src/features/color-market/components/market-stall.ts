import type { Html } from "@effect/ui/html"
import { LevelMeter } from "../../../components/game-kit/level-meter.ts"
import { RoundDots } from "../../../components/game-kit/round-dots.ts"
import { FinishCard } from "../../../components/game-kit/finish-card.ts"
import { BigButton } from "../../../components/game-kit/play-controls.ts"
import { AppConfig } from "../../../config.ts"
import { MarketDecor, marketHex } from "../../../constants/color-market.ts"
import type { Preferences } from "../../../domain/preferences.ts"
import { currentAsk } from "../../../engine/color-market.ts"
import type { MarketRound } from "../../../engine/color-market.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { ui } from "../../../styles/ui.ts"
import { ColorMarketMessage } from "../color-market-message.ts"
import type { ColorMarketModel } from "../color-market-message.ts"
import { Awning, Swatch } from "./market-art.ts"
import { Basket, Shelf } from "./market-shelf.ts"
import { ShoppingList } from "./shopping-list.ts"
import { colorName } from "./market-words.ts"

const config = AppConfig.colorMarket

const listSwatch = (list: ReadonlyArray<string>): string =>
  `conic-gradient(${list.map((color) => marketHex(color)).join(", ")}, ${marketHex(list[0] ?? "red")})`

export const Market = (
  h: Html.H<ColorMarketMessage>,
  model: ColorMarketModel,
  level: number,
  preferences: Preferences,
  text: Text,
  round: MarketRound
) => {
  const strings = text.strings.games["color-market"]
  return h.div
    .class(
      "relative flex-1 min-h-0 flex flex-col overflow-hidden border-4 border-ink rounded-5xl shadow-hard-5 compact:rounded-3xl compact:shadow-hard-3"
    )
    .style({ background: MarketDecor.wall })
    .attrs({ "data-level": String(level), "data-ask": currentAsk(round, model.taken) ?? "" })
    .children(
      Awning(h),
      h.div.class("relative flex-1 min-h-0 flex flex-col gap-2 px-3 pt-5 pb-3 compact:px-2 compact:pt-4").children(
        h.div.class("flex items-center justify-between gap-2").children(
          LevelMeter(h, { look: "climb", level, climbed: model.climbed, label: fill(strings.level, { level }) }),
          RoundDots(h, {
            look: "swatches",
            shape: "coin",
            fills: model.lists.map(listSwatch),
            current: model.round,
            total: config.rounds,
            label: fill(strings.round, { done: model.lists.length, total: config.rounds })
          })
        ),
        h.div
          .class(
            "flex-1 min-h-0 grid gap-x-4 gap-y-3 grid-cols-[200px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] [grid-template-areas:'list_shelf'_'basket_shelf'] tall:gap-y-2 tall:grid-cols-[minmax(0,1fr)] tall:grid-rows-[auto_minmax(0,1fr)_auto] tall:[grid-template-areas:'list'_'shelf'_'basket']"
          )
          .children(
            h.div
              .class("[grid-area:list] flex flex-col justify-center min-h-0")
              .children(ShoppingList(h, model, round, preferences, text)),
            h.div.class("[grid-area:shelf] min-h-0 min-w-0 flex flex-col").children(Shelf(h, model, round, text)),
            h.div
              .class("[grid-area:basket] min-w-0")
              .children(Basket(h, round, model.taken, model.between, strings.basket))
          )
      ),
      model.finished &&
        FinishCard(h, {
          look: "medal",
          title: strings.won,
          art: [
            ...model.lists.flat().map((color, index) =>
              h.button
                .key(`trophy-${index}`)
                .class(
                  ui.press,
                  "grid place-items-center size-14 rounded-full motion-safe:animate-bounce narrow:size-12",
                  model.heard === color && "outline-4 outline-offset-2 outline-sun"
                )
                .style({ animationDelay: `${index * 110}ms` })
                .attrs({ type: "button", "aria-label": colorName(text, color) })
                .on("click", ColorMarketMessage.ClickedTrophy({ color }))
                .children(Swatch(h, color, "size-13 narrow:size-11", false))
            ),
            h.p
              .key("heard")
              .class("basis-full m-0 min-h-7 text-center font-display text-[1.3rem] text-muted")
              .children(model.heard === null ? strings.tapColor : colorName(text, model.heard))
          ],
          actions: [
            BigButton(h, {
              icon: "basket",
              label: strings.again,
              message: ColorMarketMessage.ClickedAgain(),
              tone: "primary"
            }),
            BigButton(h, { icon: "grid", label: text.strings.ui.menu, message: ColorMarketMessage.ClickedBack() })
          ]
        })
    )
}
