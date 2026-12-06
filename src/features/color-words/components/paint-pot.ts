import type { Html } from "@effect/ui/html"
import { White } from "../../../constants/basic-colors.ts"
import { Ink } from "../../../constants/brand.ts"
import type { HexColor } from "../../../domain/coloring.ts"

export const PaintPot = <M>(h: Html.H<M>, ink: HexColor) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.rect.attrs({
        x: "16",
        y: "30",
        width: "68",
        height: "62",
        rx: "16",
        fill: ink,
        stroke: Ink,
        "stroke-width": "4"
      }),
      h.rect.attrs({
        x: "22",
        y: "12",
        width: "56",
        height: "20",
        rx: "7",
        fill: White,
        stroke: Ink,
        "stroke-width": "4"
      }),
      h.path.attrs({
        d: "M24 31c0 6 5 6 5 12s5 6 5 0v-12z M58 31c0 9 6 9 6 16s6 6 6-1V31z",
        fill: ink,
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      }),
      h.rect.attrs({ x: "26", y: "54", width: "8", height: "28", rx: "4", fill: White, opacity: "0.45" })
    )
