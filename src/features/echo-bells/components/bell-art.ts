import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BellPaints } from "../../../constants/echo-bells.ts"
import type { BellColor } from "../../../constants/echo-bells.ts"

export const BellArt = <M>(h: Html.H<M>, color: BellColor, lit: boolean) => {
  const paint = BellPaints[color]
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 110", "aria-hidden": "true" })
    .children(
      lit && h.circle.attrs({ cx: "50", cy: "56", r: "54", fill: paint.glow, opacity: "0.9" }),
      h.path.attrs({
        d: "M50 8c-4 0-6 3-6 6v3C28 21 20 36 20 54v18l-9 12v6h78v-6l-9-12V54c0-18-8-33-24-37v-3c0-3-2-6-6-6z",
        fill: lit ? paint.glow : paint.fill,
        stroke: Ink,
        "stroke-width": "5",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({
        d: "M32 56c0-12 5-22 14-26",
        fill: "none",
        stroke: lit ? paint.fill : paint.glow,
        "stroke-width": "6",
        "stroke-linecap": "round"
      }),
      h.path.attrs({ d: "M14 84h72", stroke: paint.shade, "stroke-width": "6", "stroke-linecap": "round" }),
      h.circle.attrs({ cx: "50", cy: "98", r: "9", fill: paint.shade, stroke: Ink, "stroke-width": "5" })
    )
}
