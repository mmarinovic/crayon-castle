import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { dealItems, hintSide, waitingItems } from "../../../engine/warm-and-cool.ts"
import type { Side, SortItem } from "../../../engine/warm-and-cool.ts"
import { fill } from "../../../i18n/text.ts"
import type { Text } from "../../../i18n/text.ts"
import { WarmAndCoolMessage, warmCoolRules } from "../warm-and-cool-message.ts"
import type { WarmAndCoolModel } from "../warm-and-cool-message.ts"
import { crayonName, strings, temperatureLabel } from "./color-words.ts"
import { Basket, LandedItem, SideZone } from "./sides.ts"
import { ItemArt } from "./sort-items.ts"
import { animate } from "../../../components/game-kit/motion.ts"

const config = AppConfig.warmAndCool

const ItemButton = (
  h: Html.H<WarmAndCoolMessage>,
  model: WarmAndCoolModel,
  item: SortItem,
  hinted: boolean,
  text: Text
) => {
  const missed = model.missed === item.id
  const button = h.button
    .key(`${item.id}-${missed ? model.oops : 0}`)
    .class(
      "group grid place-items-center size-[clamp(64px,min(17cqw,15cqh),116px)] p-1 bg-transparent border-0 rounded-full touch-none cursor-grab data-dragging:animate-none",
      hinted
        ? "bg-sun/60 outline-4 outline-sun motion-safe:animate-bounce"
        : "motion-safe:animate-[bounce_2.6s_ease-in-out_infinite]"
    )
    .attrs({
      type: "button",
      "aria-label": fill(strings(text).items[item.kind], {
        color: crayonName(text, item.color) || temperatureLabel(text, item.color)
      }),
      "aria-pressed": String(model.selected === item.id)
    })
    .attr("data-drag-id", item.id)
    .on("click", WarmAndCoolMessage.PickedItem({ id: item.id }))
    .children(
      h.span
        .class(
          "block size-full transition-transform duration-150 drop-shadow-[3px_3px_0_var(--color-ink)] group-hover:-rotate-6 group-aria-pressed:scale-115 group-aria-pressed:drop-shadow-[0_0_10px_var(--color-sun)] motion-reduce:transition-none"
        )
        .children(ItemArt(h, item.kind, item.color))
    )
  return missed ? button.onMount(animate("wobble")) : button
}

export const SortStage = (h: Html.H<WarmAndCoolMessage>, model: WarmAndCoolModel, text: Text) => {
  const s = strings(text)
  const items = model.level === null ? [] : dealItems(model.level, model.seed, config.roundSize)
  const hint = hintSide(model, warmCoolRules)
  const zone = (side: Side) => {
    const landed = model.landed.filter((entry) => entry.side === side)
    return SideZone(h, {
      side,
      label: side === "warm" ? s.warmSide : s.coolSide,
      title: side === "warm" ? s.warm : s.cool,
      count: landed.length,
      hinted: hint?.side === side,
      message: WarmAndCoolMessage.TappedSide({ side }),
      children: landed.map((entry) => {
        const item = items.find((candidate) => candidate.id === entry.id)
        return LandedItem(h, entry.id, entry.id === model.last, [
          item === undefined ? null : ItemArt(h, item.kind, item.color)
        ])
      })
    })
  }
  return h.div.class("flex flex-col gap-[clamp(8px,2cqh,20px)] size-full").children(
    h.div.class("flex-1 grid grid-cols-2 gap-[clamp(8px,2cqw,22px)] min-h-0").children(zone("warm"), zone("cool")),
    Basket(
      h,
      s.basket,
      waitingItems(model, config.roundSize)
        .slice(0, config.basketShows)
        .map((item) => ItemButton(h, model, item, hint?.item === item.id, text))
    )
  )
}
