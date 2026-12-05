import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { Ink } from "../../../constants/brand.ts"
import { LineFills, LineInks, RainbowBands, SceneHeight } from "../../../constants/line-pictures.ts"
import { fillPolygon } from "../../../engine/line-pictures.ts"
import type { LineStroke } from "../../../engine/line-pictures.ts"
import { directionAt, partialPolyline, pointAt } from "../../../engine/trace-letters.ts"
import type { TracePoint } from "../../../engine/trace-letters.ts"
import { pathLength } from "../../../engine/geometry.ts"

const { boardSize, laneWidth, inkWidth, sceneSize } = AppConfig.linePictures
const height = boardSize * SceneHeight
const at = (value: number): string => (value * boardSize).toFixed(1)
const pointsOf = (points: ReadonlyArray<TracePoint>): string =>
  points.map((point) => `${at(point.x)},${at(point.y)}`).join(" ")
const toUnit = (value: number): number => value / sceneSize

const ArrowShape = [
  [-22, -28],
  [30, 0],
  [-22, 28],
  [-10, 0]
] as const

export interface LineBoardOptions<M> {
  readonly scene: ReadonlyArray<LineStroke>
  readonly stroke: number
  readonly progress: number
  readonly pressing: boolean
  readonly label: string
  readonly press: (point: TracePoint) => M
  readonly move: (point: TracePoint) => M
  readonly release: M
}

const Line = <M>(h: Html.H<M>, points: ReadonlyArray<TracePoint>, stroke: string, width: number) =>
  h.polyline.attrs({
    points: pointsOf(points),
    fill: "none",
    stroke,
    "stroke-width": String(width),
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  })

const arcPath = (stroke: LineStroke, radius: number): string =>
  `M${at(stroke.center.x - radius)} ${at(stroke.center.y)}A${at(radius)} ${at(radius)} 0 0 1 ${at(stroke.center.x + radius)} ${at(stroke.center.y)}`

const Filling = <M>(h: Html.H<M>, stroke: LineStroke, index: number) => {
  switch (stroke.kind) {
    case "rainbow":
      return h.g
        .key(`fill-${index}`)
        .class("motion-safe:animate-swirl [transform-box:fill-box] origin-bottom")
        .children(
          RainbowBands.map((color, band) =>
            h.path.key(color).attrs({
              d: arcPath(stroke, stroke.radius + (2.5 - band) * 0.022),
              fill: "none",
              stroke: color,
              "stroke-width": "24"
            })
          )
        )
    case "sun":
      return h.g
        .key(`fill-${index}`)
        .class("motion-safe:animate-swirl [transform-box:fill-box] origin-center")
        .children(
          h.circle.attrs({
            cx: at(stroke.center.x),
            cy: at(stroke.center.y),
            r: at(stroke.radius * 1.1),
            fill: LineFills.sun,
            stroke: Ink,
            "stroke-width": "6"
          })
        )
    case "wind":
      return null
    case "ground":
    case "sea":
    case "mountains":
    case "hills":
      return h.polygon.key(`fill-${index}`).attrs({
        points: pointsOf(fillPolygon(stroke)),
        fill: LineFills[stroke.kind],
        stroke: Ink,
        "stroke-width": "6",
        "stroke-linejoin": "round"
      })
  }
}

const Guide = <M>(h: Html.H<M>, stroke: LineStroke, index: number, progress: number) => {
  const points = stroke.points
  const length = pathLength(points)
  const ahead = Math.min(progress + 0.09, length - 0.02)
  const tip = pointAt(points, Math.max(ahead, Math.min(0.08, length / 2)))
  const angle = directionAt(points, Math.max(ahead, Math.min(0.08, length / 2)))
  const tipX = tip.x * boardSize
  const tipY = tip.y * boardSize
  const arrow = ArrowShape.map(([x, y]) => {
    const px = tipX + x * Math.cos(angle) - y * Math.sin(angle)
    const py = tipY + x * Math.sin(angle) + y * Math.cos(angle)
    return `${px.toFixed(1)},${py.toFixed(1)}`
  }).join(" ")
  const start = points[0] ?? { x: 0, y: 0 }
  const pen = pointAt(points, progress)
  return h.g.key(`guide-${index}`).children(
    Line(h, partialPolyline(points, progress), LineInks[stroke.kind], inkWidth),
    h.polygon.attrs({
      points: arrow,
      fill: LineFills.arrow,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    progress <= 0
      ? h.g.key("start").children(
          h.circle.class("[transform-box:fill-box] origin-center motion-safe:animate-ping").attrs({
            cx: at(start.x),
            cy: at(start.y),
            r: "30",
            fill: LineFills.start,
            opacity: "0.45"
          }),
          h.circle.attrs({
            cx: at(start.x),
            cy: at(start.y),
            r: "30",
            fill: LineFills.start,
            stroke: Ink,
            "stroke-width": "6"
          })
        )
      : h.circle
          .key("pen")
          .attrs({ cx: at(pen.x), cy: at(pen.y), r: "28", fill: LineFills.pen, stroke: Ink, "stroke-width": "6" })
  )
}

export const LineBoard = <M>(h: Html.H<M>, options: LineBoardOptions<M>) => {
  const current = options.scene[options.stroke]
  return h.div.class("relative w-[min(100cqw,calc(100cqh/0.7))] aspect-[1000/700] touch-none select-none").children(
    h.svg
      .class("absolute inset-0 size-full border-3 border-ink rounded-4xl shadow-hard-6 bg-white overflow-hidden")
      .attrs({ viewBox: `0 0 ${boardSize} ${height}`, role: "img", "aria-label": options.label })
      .children(
        h.rect.attrs({ x: "0", y: "0", width: String(boardSize), height: String(height), fill: LineFills.sky }),
        options.scene.map((stroke, index) => (index < options.stroke ? Filling(h, stroke, index) : null)),
        options.scene.map((stroke, index) =>
          h.g.key(`line-${index}`).children(
            index < options.stroke
              ? Line(h, stroke.points, LineInks[stroke.kind], inkWidth)
              : [
                  Line(h, stroke.points, LineFills.lane, laneWidth),
                  h.polyline.attrs({
                    points: pointsOf(stroke.points),
                    fill: "none",
                    stroke: LineFills.guide,
                    "stroke-width": "9",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    "stroke-dasharray": "0 22",
                    opacity: index === options.stroke ? "0.9" : "0.35"
                  })
                ]
          )
        ),
        current !== undefined && Guide(h, current, options.stroke, options.progress)
      ),
    Canvas.view(h, {
      width: sceneSize,
      height: sceneSize * SceneHeight,
      shapes: [],
      onPointerDown: ({ x, y }) => options.press({ x: toUnit(x), y: toUnit(y) }),
      onPointerMove: ({ x, y }) => (options.pressing ? options.move({ x: toUnit(x), y: toUnit(y) }) : undefined),
      onPointerUp: options.release
    })
      .class("absolute inset-0 cursor-pointer touch-none")
      .style({ width: "100%", height: "100%" })
      .attr("aria-hidden", "true")
  )
}
