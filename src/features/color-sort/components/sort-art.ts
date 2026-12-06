import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BasketRim, BasketWeave, ToyShine } from "../../../constants/color-sort.ts"
import type { ToyKind } from "../../../constants/color-sort.ts"
import { heartPolygon, starPolygon } from "../../../engine/geometry.ts"
import type { Polygon } from "../../../engine/geometry.ts"

const pathOf = (polygon: Polygon): string =>
  `M${polygon.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join("L")}Z`

const outline = { stroke: Ink, "stroke-width": "5", "stroke-linejoin": "round" } as const

const ToyShape = <M>(h: Html.H<M>, kind: ToyKind, color: string) => {
  switch (kind) {
    case "ball":
      return h.g.children(
        h.circle.attrs({ cx: "50", cy: "50", r: "38", fill: color, ...outline }),
        h.path.attrs({ d: "M14 50h72 M50 12c-14 12-14 64 0 76", fill: "none", ...outline, "stroke-width": "3" })
      )
    case "star":
      return h.path.attrs({ d: pathOf(starPolygon({ x: 50, y: 54 }, 44, 20)), fill: color, ...outline })
    case "heart":
      return h.path.attrs({ d: pathOf(heartPolygon({ x: 50, y: 52 }, 42)), fill: color, ...outline })
    case "block":
      return h.g.children(
        h.rect.attrs({ x: "14", y: "14", width: "72", height: "72", rx: "12", fill: color, ...outline }),
        h.circle.attrs({ cx: "50", cy: "50", r: "14", fill: "none", ...outline, "stroke-width": "4" })
      )
    case "drop":
      return h.path.attrs({ d: "M50 8C38 30 20 46 20 62a30 30 0 0 0 60 0C80 46 62 30 50 8z", fill: color, ...outline })
  }
}

export const ToyArt = <M>(h: Html.H<M>, kind: ToyKind, color: string) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(ToyShape(h, kind, color), h.circle.attrs({ cx: "34", cy: "34", r: "6", fill: ToyShine, opacity: "0.55" }))

export const BasketArt = <M>(h: Html.H<M>, tag: string, count: number) =>
  h.svg
    .class("w-full overflow-visible")
    .attrs({ viewBox: "0 0 140 110", "aria-hidden": "true" })
    .children(
      Array.from({ length: Math.min(count, 6) }, (_, index) =>
        h.circle.key(String(index)).attrs({
          cx: String(34 + (index % 3) * 36),
          cy: String(index < 3 ? 34 : 22),
          r: "15",
          fill: tag,
          ...outline,
          "stroke-width": "3"
        })
      ),
      h.path.attrs({ d: "M8 40h124l-14 62H22z", fill: BasketWeave, ...outline }),
      h.path.attrs({
        d: "M20 58h100 M24 76h92 M44 40l-6 62 M70 40v62 M96 40l6 62",
        fill: "none",
        stroke: BasketRim,
        "stroke-width": "4"
      }),
      h.rect.attrs({ x: "4", y: "32", width: "132", height: "14", rx: "7", fill: BasketRim, ...outline }),
      h.rect.attrs({ x: "46", y: "58", width: "48", height: "26", rx: "8", fill: tag, ...outline, "stroke-width": "4" })
    )
