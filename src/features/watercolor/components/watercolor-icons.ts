import type { Html } from "@effect/ui/html"
import { WatercolorIcon } from "../../../constants/watercolor.ts"
import type { WatercolorBrush } from "../../../engine/watercolor.ts"

const line = { stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }

export const BrushIcon = <M>(h: Html.H<M>, brush: WatercolorBrush, ink: string) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      brush === "drop"
        ? [
            h.path.attrs({ d: "M18 4c5 7 9 11.5 9 17a9 9 0 0 1-18 0c0-5.5 4-10 9-17z", fill: ink, ...line }),
            h.path.attrs({ d: "M13.5 22a4.5 4.5 0 0 0 4.5 4.5", ...line, stroke: WatercolorIcon.shine })
          ]
        : [
            h.path.attrs({
              d: "M6 31c6-2 9-1 14-3s8-5 10-6",
              stroke: brush === "water" ? WatercolorIcon.water : ink,
              "stroke-width": "5",
              "stroke-linecap": "round",
              opacity: "0.55"
            }),
            h.path.attrs({ d: "M30 4L18 19", ...line, stroke: WatercolorIcon.handle, "stroke-width": "5" }),
            h.path.attrs({ d: "M30 4L18 19", ...line, "stroke-width": "1.4" }),
            h.path.attrs({
              d: "M18 19c-3 0-5 2-6 5s-3 4-4 4c3 1 8 1 10-2s2-5 0-7z",
              fill: brush === "water" ? WatercolorIcon.water : ink,
              ...line,
              "stroke-width": "2"
            })
          ]
    )
