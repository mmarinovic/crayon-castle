import type { Html } from "@effect/ui/html"
import { BubbleIcon } from "../../../constants/bubble-print.ts"
import type { BubbleWand } from "../../../engine/bubble-print.ts"

const line = { stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }

const Bubbles: Readonly<Record<BubbleWand, ReadonlyArray<readonly [number, number, number]>>> = {
  big: [[18, 16, 11]],
  stream: [
    [9, 26, 5],
    [17, 17, 6],
    [27, 8, 5]
  ],
  foam: [
    [12, 14, 6],
    [23, 13, 5],
    [18, 23, 6],
    [8, 25, 4],
    [28, 23, 4]
  ]
}

export const WandIcon = <M>(h: Html.H<M>, wand: BubbleWand, ink: string) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      Bubbles[wand].map(([cx, cy, r]) =>
        h.g.key(`${cx}-${cy}`).children(
          h.circle.attrs({ cx: String(cx), cy: String(cy), r: String(r), fill: BubbleIcon.film, ...line }),
          h.circle.attrs({
            cx: String(cx),
            cy: String(cy),
            r: String(Math.max(1, r - 2.2)),
            stroke: ink,
            "stroke-width": "2"
          }),
          h.path.attrs({
            d: `M${cx - r * 0.55} ${cy - r * 0.1}a${r * 0.55} ${r * 0.55} 0 0 1 ${r * 0.45} -${r * 0.45}`,
            stroke: BubbleIcon.shine,
            "stroke-width": "2",
            "stroke-linecap": "round"
          })
        )
      ),
      wand === "big" && h.path.attrs({ d: "M18 27v6", ...line, "stroke-width": "3" })
    )
