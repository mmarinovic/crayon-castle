import type { Html } from "@effect/ui/html"
import { SplatterIcon } from "../../../constants/splatter.ts"
import type { SplatterBrush } from "../../../engine/splatter.ts"

const line = { stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }

const Drops: Readonly<Record<SplatterBrush, ReadonlyArray<readonly [number, number, number]>>> = {
  mist: [
    [22, 8, 1.6],
    [27, 11, 1.4],
    [25, 5, 1.2],
    [30, 6, 1.5],
    [29, 15, 1.2],
    [20, 4, 1.3],
    [32, 11, 1.1]
  ],
  flick: [
    [23, 9, 2.6],
    [28, 6, 2],
    [29, 13, 2.2],
    [32, 9, 1.5]
  ],
  blob: [
    [25, 9, 5],
    [32, 15, 2.2]
  ]
}

export const BrushIcon = <M>(h: Html.H<M>, brush: SplatterBrush, ink: string) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      h.path.attrs({ d: "M4 32l9-9", ...line, stroke: SplatterIcon.handle, "stroke-width": "5" }),
      h.path.attrs({ d: "M4 32l9-9", ...line, "stroke-width": "1.5" }),
      h.path.attrs({ d: "M12 20l4 4", ...line, stroke: SplatterIcon.ferrule, "stroke-width": "6" }),
      h.path.attrs({ d: "M14.5 18.5c2-3 4-4 6-4.5-.5 2-1.5 4-4.5 6z", fill: ink, ...line }),
      Drops[brush].map(([cx, cy, r]) =>
        h.circle
          .key(`${cx}-${cy}`)
          .attrs({ cx: String(cx), cy: String(cy), r: String(r), fill: ink, ...line, "stroke-width": "1.2" })
      )
    )
