import type { Html } from "@effect/ui/html"
import { StampIcon as StampColors } from "../../../constants/stamp-prints.ts"
import { stampLines, stampOutline } from "../../../engine/stamp-prints.ts"
import type { StampShape } from "../../../engine/stamp-prints.ts"

const Fill: Readonly<Record<StampShape, string>> = {
  leaf: StampColors.leaf,
  apple: StampColors.apple,
  lemon: StampColors.lemon,
  star: StampColors.shape,
  heart: StampColors.shape,
  circle: StampColors.shape
}

const toPath = (points: ReadonlyArray<{ readonly x: number; readonly y: number }>, size: number, closed: boolean) =>
  `${points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${(18 + point.x * size).toFixed(1)} ${(18 + point.y * size).toFixed(1)}`
    )
    .join(" ")}${closed ? "z" : ""}`

export const StampIcon = <M>(h: Html.H<M>, shape: StampShape, ink: string) =>
  h.svg
    .class("size-9")
    .attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: toPath(stampOutline(shape), 14, true),
        fill: shape === "star" || shape === "heart" || shape === "circle" ? ink : Fill[shape],
        stroke: StampColors.line,
        "stroke-width": "2.2",
        "stroke-linejoin": "round"
      }),
      stampLines(shape).map((line, index) =>
        h.path.key(String(index)).attrs({
          d: toPath(line.points, 14, false),
          stroke: StampColors.line,
          "stroke-width": "1.3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      )
    )
