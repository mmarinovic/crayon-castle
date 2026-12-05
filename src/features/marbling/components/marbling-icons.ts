import type { Html } from "@effect/ui/html"
import { MarblingIcon } from "../../../constants/marbling.ts"
import type { MarblingTool } from "../../../engine/marbling.ts"

const stroke = { stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }

export const ToolIcon = <M>(h: Html.H<M>, tool: MarblingTool) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      tool === "drop"
        ? [
            h.path.attrs({
              d: "M18 5c5 7 9 11.5 9 16.5a9 9 0 0 1-18 0C9 16.5 13 12 18 5z",
              fill: MarblingIcon.drop,
              ...stroke
            }),
            h.path.attrs({ d: "M14 22a4 4 0 0 0 4 4", ...stroke, stroke: MarblingIcon.shine })
          ]
        : tool === "stylus"
          ? [
              h.path.attrs({ d: "M26 4L12 26", ...stroke, "stroke-width": "4" }),
              h.circle.attrs({ cx: "11", cy: "28", r: "4", fill: MarblingIcon.stylus, ...stroke })
            ]
          : [
              h.path.attrs({ d: "M5 9h26", ...stroke, "stroke-width": "4" }),
              ...[8, 14, 20, 26].map((x) =>
                h.path.key(String(x)).attrs({ d: `M${x + 1} 9v18`, ...stroke, "stroke-width": "3" })
              )
            ]
    )

export const SetSwatch = <M>(h: Html.H<M>, colors: ReadonlyArray<string>) =>
  h.span.class("block size-9 rounded-full border-3 border-ink").style({
    background: `conic-gradient(${colors.map((color, index) => `${color} ${(index / colors.length) * 360}deg ${((index + 1) / colors.length) * 360}deg`).join(",")})`
  })
