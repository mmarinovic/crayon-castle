import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { SideColors } from "../../../constants/warm-and-cool.ts"
import type { SortItemKind } from "../../../constants/warm-and-cool.ts"

const stroke = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round", "stroke-linecap": "round" } as const

const shine = { fill: SideColors.frost, "fill-opacity": "0.5" } as const

export const ItemArt = <M>(h: Html.H<M>, kind: SortItemKind, color: string) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 64 64", "aria-hidden": "true" })
    .children(
      kind === "balloon"
        ? [
            h.path.key("string").attrs({ d: "M32 48c-4 5 4 8 0 14", fill: "none", ...stroke, "stroke-width": "2.5" }),
            h.path.key("knot").attrs({ d: "M28 50h8l-4-5z", fill: color, ...stroke, "stroke-width": "2.5" }),
            h.ellipse.key("body").attrs({ cx: "32", cy: "25", rx: "18", ry: "21", fill: color, ...stroke }),
            h.ellipse
              .key("shine")
              .attrs({ cx: "25", cy: "17", rx: "4", ry: "7", transform: "rotate(25 25 17)", ...shine })
          ]
        : kind === "leaf"
          ? [
              h.path.key("body").attrs({ d: "M32 4C54 14 58 40 32 60 6 40 10 14 32 4z", fill: color, ...stroke }),
              h.path
                .key("vein")
                .attrs({ d: "M32 14v42 M32 30l-9-7 M32 40l10-8", fill: "none", ...stroke, "stroke-width": "2.5" })
            ]
          : kind === "fish"
            ? [
                h.path.key("tail").attrs({ d: "M14 32L2 20v24z", fill: color, ...stroke }),
                h.path
                  .key("body")
                  .attrs({ d: "M12 32c8-14 30-18 44-6 4 3 4 9 0 12-14 12-36 8-44-6z", fill: color, ...stroke }),
                h.path.key("fin").attrs({ d: "M30 22c4-6 10-8 14-6", fill: "none", ...stroke, "stroke-width": "2.5" }),
                h.circle.key("eye").attrs({ cx: "47", cy: "29", r: "3", fill: Ink })
              ]
            : kind === "blob"
              ? [
                  h.path.key("body").attrs({
                    d: "M30 6c10-2 16 6 22 10s8 14 4 22-4 16-14 18-18 2-24-4S4 40 6 30 20 8 30 6z",
                    fill: color,
                    ...stroke
                  }),
                  h.ellipse
                    .key("shine")
                    .attrs({ cx: "22", cy: "20", rx: "6", ry: "4", transform: "rotate(-30 22 20)", ...shine })
                ]
              : [
                  h.path.key("tip").attrs({ d: "M50 14l10-10-4 14z", fill: color, ...stroke }),
                  h.path.key("body").attrs({ d: "M12 44L46 10l10 10-34 34z", fill: color, ...stroke }),
                  h.path
                    .key("wrap")
                    .attrs({ d: "M20 36l10 10 M34 22l10 10", fill: "none", ...stroke, "stroke-width": "2.5" }),
                  h.path.key("end").attrs({ d: "M12 44l10 10-8 4-6-6z", fill: color, ...stroke })
                ]
    )
