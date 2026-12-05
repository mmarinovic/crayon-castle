import type { Html } from "@effect/ui/html"
import { Ink } from "../../constants/brand.ts"
import type { KidShape } from "../../constants/kid-shapes.ts"
import { heartPolygon, starPolygon } from "../../engine/geometry.ts"
import type { Polygon } from "../../engine/geometry.ts"
import type { HexColor } from "../../domain/coloring.ts"

const pathOf = (polygon: Polygon): string =>
  `M${polygon.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join("L")}Z`

export const kidShapePath = (shape: KidShape, x: number, y: number, size: number): string => {
  const half = size / 2
  switch (shape) {
    case "circle":
      return `M${x - half} ${y}a${half} ${half} 0 1 0 ${size} 0a${half} ${half} 0 1 0 ${-size} 0z`
    case "square": {
      const side = half * 0.9
      return `M${x - side} ${y - side}h${side * 2}v${side * 2}h${-side * 2}z`
    }
    case "triangle":
      return `M${x} ${y - half}L${x + half} ${y + half * 0.8}H${x - half}z`
    case "star":
      return pathOf(starPolygon({ x, y: y + half * 0.08 }, half * 1.05, half * 0.45))
    case "heart":
      return pathOf(heartPolygon({ x, y: y - half * 0.05 }, half * 0.98))
    case "diamond":
      return `M${x} ${y - half}L${x + half * 0.78} ${y}L${x} ${y + half}L${x - half * 0.78} ${y}z`
  }
}

export const KidShapeArt = <M>(
  h: Html.H<M>,
  options: {
    readonly shape: KidShape
    readonly fill: HexColor
    readonly x: number
    readonly y: number
    readonly size: number
    readonly line?: number
  }
) =>
  h.path.attrs({
    d: kidShapePath(options.shape, options.x, options.y, options.size),
    fill: options.fill,
    stroke: Ink,
    "stroke-width": String(options.line ?? 4),
    "stroke-linejoin": "round"
  })
