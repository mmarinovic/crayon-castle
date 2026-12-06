import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { PizzaTrims, ToppingInks } from "../../../constants/pizza-maker.ts"
import type { Topping } from "../../../constants/pizza-maker.ts"
import { spotAt } from "../../../engine/pizza-maker.ts"
import type { PlacedTopping } from "../../../engine/pizza-maker.ts"

const line = { stroke: Ink, "stroke-width": "1.6", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

export const ToppingShape = <M>(h: Html.H<M>, topping: Topping) => {
  const ink = ToppingInks[topping]
  switch (topping) {
    case "pepperoni":
      return h.g.children(
        h.circle.attrs({ cx: "0", cy: "0", r: "9", fill: ink.fill, ...line }),
        h.circle.attrs({ cx: "-3", cy: "-3", r: "1.6", fill: ink.detail }),
        h.circle.attrs({ cx: "3.5", cy: "-1", r: "1.4", fill: ink.detail }),
        h.circle.attrs({ cx: "-1", cy: "4", r: "1.5", fill: ink.detail })
      )
    case "mushroom":
      return h.g.children(
        h.path.attrs({ d: "M-3 1h6l1 7h-8z", fill: ink.fill, ...line }),
        h.path.attrs({ d: "M-9 2a9 8 0 0 1 18 0z", fill: ink.fill, ...line }),
        h.path.attrs({
          d: "M-5 -2h.1 M1 -5h.1 M4 -1h.1",
          stroke: ink.detail,
          "stroke-width": "2.4",
          "stroke-linecap": "round"
        })
      )
    case "olive":
      return h.path.attrs({
        d: "M0 -8a8 8 0 1 1 0 16a8 8 0 1 1 0-16z M0 -3a3 3 0 1 0 0 6a3 3 0 1 0 0-6z",
        fill: ink.fill,
        "fill-rule": "evenodd",
        ...line
      })
    case "pepper":
      return h.path.attrs({
        d: "M-8 -3c0-6 6-7 8-5 2-2 8-1 8 5 0 7-4 11-8 11s-8-4-8-11z M-4 -2c0-3 2-3 4-2 2-1 4-1 4 2 0 4-2 7-4 7s-4-3-4-7z",
        fill: ink.fill,
        "fill-rule": "evenodd",
        ...line
      })
    case "pineapple":
      return h.g.children(
        h.path.attrs({ d: "M-8 7l8-15 8 15z", fill: ink.fill, ...line }),
        h.path.attrs({ d: "M-3 4l3-5 3 5", fill: "none", stroke: ink.detail, "stroke-width": "1.6" })
      )
    case "tomato":
      return h.g.children(
        h.circle.attrs({ cx: "0", cy: "0", r: "9", fill: ink.fill, ...line }),
        h.circle.attrs({ cx: "0", cy: "0", r: "6", fill: ink.detail }),
        [0, 90, 180, 270].map((turn) =>
          h.path.key(`seed-${turn}`).attrs({
            d: "M1.2 -1.2c2.6-.6 3.6.6 3.2 3.2-2.6.4-3.8-.6-3.2-3.2z",
            fill: ink.fill,
            transform: `rotate(${turn})`
          })
        ),
        h.path.attrs({ d: "M-1.5 -8.5l1.5 2 1.5-2", fill: "none", stroke: PizzaTrims.stem, "stroke-width": "1.6" })
      )
  }
}

export const ToppingIcon = <M>(h: Html.H<M>, topping: Topping) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "-11 -11 22 22", "aria-hidden": "true" })
    .children(ToppingShape(h, topping))

export const HalfIcon = <M>(h: Html.H<M>, half: number, halves: number) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 40 40", "aria-hidden": "true" })
    .children(
      h.circle.attrs({ cx: "20", cy: "20", r: "17", fill: PizzaTrims.slice, stroke: Ink, "stroke-width": "3" }),
      h.path.attrs({
        d:
          halves <= 1
            ? "M20 3a17 17 0 1 1 0 34a17 17 0 1 1 0-34z"
            : half === 0
              ? "M20 3a17 17 0 0 0 0 34z"
              : "M20 3a17 17 0 0 1 0 34z",
        fill: PizzaTrims.crust,
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      })
    )

export interface PizzaArtOptions<M> {
  readonly halves: number
  readonly placed: ReadonlyArray<PlacedTopping>
  readonly half: number | null
  readonly baked: boolean
  readonly remove: ((index: number) => M) | null
  readonly pickHalf: ((half: number) => M) | null
  readonly removeLabel: (topping: Topping) => string
  readonly halfLabel: (half: number) => string
}

const cheesePath = (() => {
  const bumps = 18
  const points = Array.from({ length: bumps * 2 }, (_, index) => {
    const angle = (index / (bumps * 2)) * Math.PI * 2
    const radius = index % 2 === 0 ? 76 : 70
    return `${(100 + radius * Math.cos(angle)).toFixed(1)} ${(100 + radius * Math.sin(angle)).toFixed(1)}`
  })
  return `M${points.join(" L")}z`
})()

export const PizzaArt = <M>(h: Html.H<M>, options: PizzaArtOptions<M>) => {
  const size = options.halves > 1 ? 1.12 : 1.45
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 200 200", "aria-hidden": options.remove === null ? "true" : undefined })
    .children(
      h.circle.attrs({
        cx: "100",
        cy: "100",
        r: "94",
        fill: options.baked ? PizzaTrims.crustEdge : PizzaTrims.crust,
        stroke: Ink,
        "stroke-width": "4"
      }),
      h.circle.attrs({ cx: "100", cy: "100", r: "82", fill: PizzaTrims.sauce, stroke: Ink, "stroke-width": "2" }),
      h.path.attrs({ d: cheesePath, fill: PizzaTrims.cheese, stroke: PizzaTrims.crustEdge, "stroke-width": "1.5" }),
      options.halves > 1 &&
        Array.from({ length: options.halves }, (_, half) => {
          const picked = options.half === half
          const area = h.path.key(`half-${half}`).attrs({
            d: half === 0 ? "M100 6a94 94 0 0 0 0 188z" : "M100 6a94 94 0 0 1 0 188z",
            fill: Ink,
            "fill-opacity": picked || options.half === null ? "0" : "0.22",
            stroke: picked ? Ink : "none",
            "stroke-width": "4",
            "stroke-dasharray": "10 7"
          })
          return options.pickHalf === null
            ? area
            : area
                .class("cursor-pointer")
                .attrs({ role: "button", "aria-label": options.halfLabel(half) })
                .on("click", options.pickHalf(half))
        }),
      options.halves > 1 &&
        h.path.attrs({ d: "M100 8v184", stroke: Ink, "stroke-width": "3", "stroke-dasharray": "6 6", opacity: "0.6" }),
      options.placed.map((item, index) => {
        const spot = spotAt(item.spot, item.half, options.halves)
        const g = h.g.key(`${item.half}-${item.spot}-${item.topping}`).attrs({
          transform: `translate(${(100 + spot.x * 100).toFixed(1)} ${(100 + spot.y * 100).toFixed(1)}) rotate(${spot.turn}) scale(${size})`
        })
        return (
          options.remove === null
            ? g
            : g
                .class("cursor-pointer")
                .attrs({ role: "button", "aria-label": options.removeLabel(item.topping) })
                .on("click", options.remove(index))
        ).children(
          h.g
            .class("motion-safe:animate-swirl [transform-box:fill-box] origin-center")
            .children(ToppingShape(h, item.topping))
        )
      }),
      options.baked &&
        h.path.key("steam").class("motion-safe:animate-pulse").attrs({
          d: "M70 30c-6-8 6-12 0-20 M100 26c-6-8 6-12 0-20 M130 30c-6-8 6-12 0-20",
          fill: "none",
          stroke: PizzaTrims.slice,
          "stroke-width": "5",
          "stroke-linecap": "round"
        })
    )
}
