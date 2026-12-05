import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { AppConfig } from "../../../config.ts"
import { PondTrims } from "../../../constants/fish-pond.ts"

const GhostFill = String(AppConfig.fishPond.ghostFill)

export const FishArt = <M>(
  h: Html.H<M>,
  fill: string,
  options: { readonly flip?: boolean; readonly ghost?: boolean } = {}
) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 64", "aria-hidden": "true" })
    .children(
      h.g.attr("transform", options.flip === true ? "translate(100 0) scale(-1 1)" : undefined).children(
        h.path.attrs({
          d: "M70 32l24-20c3 8 3 32 0 40z",
          fill,
          "fill-opacity": options.ghost === true ? GhostFill : undefined,
          stroke: Ink,
          "stroke-width": "4",
          "stroke-linejoin": "round",
          "stroke-dasharray": options.ghost === true ? "6 5" : "none"
        }),
        h.path.attrs({
          d: "M6 32C14 14 32 6 48 6s28 12 26 26c2 14-10 26-26 26S14 50 6 32z",
          fill,
          "fill-opacity": options.ghost === true ? GhostFill : undefined,
          stroke: Ink,
          "stroke-width": "4",
          "stroke-linejoin": "round",
          "stroke-dasharray": options.ghost === true ? "6 5" : "none"
        }),
        h.path.attrs({
          d: "M40 20c6 6 6 18 0 24",
          fill: "none",
          stroke: Ink,
          "stroke-width": "3",
          "stroke-linecap": "round"
        }),
        h.circle.attrs({ cx: "22", cy: "27", r: "6", fill: PondTrims.eye, stroke: Ink, "stroke-width": "2.5" }),
        h.circle.attrs({ cx: "21", cy: "27", r: "2.8", fill: Ink }),
        h.path.attrs({
          d: "M10 38c3 2 6 2 8 0",
          fill: "none",
          stroke: Ink,
          "stroke-width": "2.5",
          "stroke-linecap": "round"
        })
      )
    )
