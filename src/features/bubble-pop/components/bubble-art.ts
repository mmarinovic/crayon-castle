import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BubbleTrims } from "../../../constants/bubble-pop.ts"

export const BubbleArt = <M>(h: Html.H<M>, paint: string, options: { readonly ghost?: boolean } = {}) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.circle.attrs({
        cx: "50",
        cy: "50",
        r: "44",
        fill: paint,
        "fill-opacity": options.ghost === true ? "0.2" : "0.92",
        stroke: Ink,
        "stroke-width": "5",
        "stroke-dasharray": options.ghost === true ? "9 7" : "none"
      }),
      options.ghost !== true &&
        h.path.attrs({
          d: "M24 44a27 27 0 0 1 20-20",
          fill: "none",
          stroke: BubbleTrims.shine,
          "stroke-width": "8",
          "stroke-linecap": "round"
        }),
      options.ghost !== true && h.circle.attrs({ cx: "70", cy: "30", r: "5", fill: BubbleTrims.shine })
    )
