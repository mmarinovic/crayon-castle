import type { Html } from "@effect/ui/html"
import type { Topping } from "../../../constants/pizza-maker.ts"
import type { PizzaMiss, PizzaOrder } from "../../../engine/pizza-maker.ts"
import { HalfIcon, ToppingIcon } from "./pizza-art.ts"

export interface OrderCardOptions {
  readonly order: PizzaOrder
  readonly title: string
  readonly label: string
  readonly missed: PizzaMiss | null
  readonly oops: number
  readonly half: number | null
  readonly askLabel: (topping: Topping, count: number) => string
}

export const OrderCard = <M>(h: Html.H<M>, options: OrderCardOptions) => {
  const halves = options.order.halves.length
  return h.div
    .key("order")
    .class(
      "flex flex-col items-stretch gap-1.5 w-[min(34cqw,46cqh)] p-2 border-3 border-ink rounded-3xl bg-cream shadow-hard-3 -rotate-2 tall:w-[min(44cqw,40cqh)]"
    )
    .attrs({ role: "img", "aria-label": options.label })
    .children(
      h.span.class("font-display text-center text-[clamp(0.9rem,2.4cqh,1.2rem)] leading-none").children(options.title),
      options.order.halves.map((asks, half) =>
        h.div
          .key(`half-${half}`)
          .class(
            "flex items-center gap-1.5 p-1 rounded-2xl",
            halves > 1 && options.half === half && "bg-butter outline-3 outline-ink outline-dashed"
          )
          .children(
            halves > 1 && h.span.class("flex-none size-[clamp(22px,5cqh,34px)]").children(HalfIcon(h, half, halves)),
            h.div.class("flex flex-col gap-1 min-w-0 flex-1").children(
              asks.map((ask) => {
                const miss =
                  options.missed !== null && options.missed.half === half && options.missed.topping === ask.topping
                return h.div
                  .key(`${ask.topping}-${miss ? options.oops : 0}`)
                  .class(
                    "flex flex-wrap items-center gap-0.5 min-h-[clamp(20px,5cqh,34px)] px-1 rounded-xl",
                    miss && "bg-blush motion-safe:animate-swirl"
                  )
                  .attrs({ "aria-label": options.askLabel(ask.topping, ask.count) })
                  .children(
                    options.order.digits
                      ? [
                          h.span
                            .key("digit")
                            .class(
                              "font-display text-[clamp(1.1rem,3.6cqh,1.7rem)] leading-none min-w-[1.2ch] text-center"
                            )
                            .children(String(ask.count)),
                          h.span.key("icon").class("size-[clamp(20px,5cqh,32px)]").children(ToppingIcon(h, ask.topping))
                        ]
                      : Array.from({ length: ask.count }, (_, index) =>
                          h.span
                            .key(`icon-${index}`)
                            .class("size-[clamp(18px,4.4cqh,30px)]")
                            .children(ToppingIcon(h, ask.topping))
                        )
                  )
              })
            )
          )
      )
    )
}
