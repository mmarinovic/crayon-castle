import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { CelebrationColors, Ink } from "../../../constants/brand.ts"
import { TraceColors } from "../../../constants/trace-letters.ts"
import { directionAt, partialPolyline, pointAt } from "../../../engine/trace-letters.ts"
import type { TracePoint } from "../../../engine/trace-letters.ts"
import { TraceLettersMessage } from "../trace-letters-message.ts"
import { pathLength } from "../../../engine/geometry.ts"
import { White } from "../../../constants/basic-colors.ts"

const { boardSize, laneWidth, inkWidth, sceneSize, padding } = AppConfig.traceLetters
const span = boardSize - padding * 2
const at = (value: number): number => padding + value * span
const pointsOf = (points: ReadonlyArray<TracePoint>): string =>
  points.map((point) => `${at(point.x).toFixed(1)},${at(point.y).toFixed(1)}`).join(" ")
const toUnit = (value: number): number => ((value / sceneSize) * boardSize - padding) / span

const StarPath = "M0-10l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"
const ArrowShape = [
  [-28, -36],
  [38, 0],
  [-28, 36],
  [-12, 0]
] as const
const CheerStars = [
  [0.1, 0.12, 0],
  [0.9, 0.12, 160],
  [0.92, 0.5, 320],
  [0.08, 0.55, 480],
  [0.16, 0.94, 640],
  [0.86, 0.92, 800],
  [0.5, 0.97, 960]
] as const

export interface TraceBoardOptions {
  readonly strokes: ReadonlyArray<ReadonlyArray<TracePoint>>
  readonly stroke: number
  readonly progress: number
  readonly label: string
  readonly pressing: boolean
}

const colorOf = (index: number): string => TraceColors.strokes[index % TraceColors.strokes.length] ?? TraceColors.ink

const Line = (h: Html.H<TraceLettersMessage>, points: ReadonlyArray<TracePoint>, stroke: string, width: number) =>
  h.polyline.attrs({
    points: pointsOf(points),
    fill: "none",
    stroke,
    "stroke-width": String(width),
    "stroke-linecap": "round",
    "stroke-linejoin": "round"
  })

const Star = (
  h: Html.H<TraceLettersMessage>,
  key: string,
  point: TracePoint,
  scale: number,
  delay: number,
  index: number
) =>
  h.g
    .key(key)
    .attr("transform", `translate(${at(point.x)} ${at(point.y)}) scale(${scale})`)
    .children(
      h.path
        .class("[transform-box:fill-box] origin-center opacity-0 motion-safe:animate-reveal-star")
        .style({ animationDelay: `${delay}ms` })
        .attrs({
          d: StarPath,
          fill: CelebrationColors[index % CelebrationColors.length] ?? CelebrationColors[0],
          stroke: Ink,
          "stroke-width": "1.4",
          "stroke-linejoin": "round"
        })
    )

const Paper = (h: Html.H<TraceLettersMessage>) =>
  h.g.attr("aria-hidden", "true").children(
    h.line.attrs({
      x1: "30",
      y1: String(at(0.2)),
      x2: "970",
      y2: String(at(0.2)),
      stroke: TraceColors.lane,
      "stroke-width": "6"
    }),
    h.line.attrs({
      x1: "30",
      y1: String(at(0.55)),
      x2: "970",
      y2: String(at(0.55)),
      stroke: TraceColors.lane,
      "stroke-width": "6",
      "stroke-dasharray": "24 18"
    }),
    h.line.attrs({
      x1: "30",
      y1: String(at(0.9)),
      x2: "970",
      y2: String(at(0.9)),
      stroke: TraceColors.lane,
      "stroke-width": "6"
    })
  )

const Guide = (h: Html.H<TraceLettersMessage>, options: TraceBoardOptions, points: ReadonlyArray<TracePoint>) => {
  const length = pathLength(points)
  const start = points[0] ?? { x: 0, y: 0 }
  const ahead = Math.min(Math.max(options.progress + 0.11, length < 0.35 ? length * 0.55 : 0), length - 0.03)
  const tip = pointAt(points, Math.max(ahead, Math.min(0.1, length / 2)))
  const angle = directionAt(points, Math.max(ahead, Math.min(0.1, length / 2)))
  const arrow = ArrowShape.map(([x, y]) => {
    const px = at(tip.x) + x * Math.cos(angle) - y * Math.sin(angle)
    const py = at(tip.y) + x * Math.sin(angle) + y * Math.cos(angle)
    return `${px.toFixed(1)},${py.toFixed(1)}`
  }).join(" ")
  const pen = pointAt(points, options.progress)
  return h.g.key(`guide-${options.stroke}`).children(
    Line(h, partialPolyline(points, options.progress), colorOf(options.stroke), inkWidth),
    h.polygon.attrs({
      points: arrow,
      fill: TraceColors.arrow,
      stroke: TraceColors.ink,
      "stroke-width": "6",
      "stroke-linejoin": "round"
    }),
    options.progress <= 0
      ? h.g.key("start").children(
          h.circle.class("[transform-box:fill-box] origin-center motion-safe:animate-ping").attrs({
            cx: String(at(start.x)),
            cy: String(at(start.y)),
            r: "40",
            fill: TraceColors.start,
            opacity: "0.45"
          }),
          h.circle.attrs({
            cx: String(at(start.x)),
            cy: String(at(start.y)),
            r: "40",
            fill: TraceColors.start,
            stroke: TraceColors.ink,
            "stroke-width": "7"
          }),
          h.svgText
            .class("font-display select-none")
            .attrs({
              x: String(at(start.x)),
              y: String(at(start.y)),
              "text-anchor": "middle",
              "dominant-baseline": "central",
              "font-size": "48",
              "font-weight": "800",
              fill: White
            })
            .children(String(options.stroke + 1))
        )
      : h.circle.key("pen").attrs({
          cx: String(at(pen.x)),
          cy: String(at(pen.y)),
          r: "38",
          fill: TraceColors.pen,
          stroke: TraceColors.ink,
          "stroke-width": "7"
        })
  )
}

export const TraceBoard = (h: Html.H<TraceLettersMessage>, options: TraceBoardOptions) => {
  const finished = options.stroke >= options.strokes.length
  const current = options.strokes[options.stroke]
  const lastDone = options.strokes[options.stroke - 1]
  return h.div
    .class(
      "size-full grid place-items-center border-3 border-ink rounded-4xl bg-white shadow-hard-6 overflow-hidden touch-none select-none @container-size"
    )
    .children(
      h.div.class("relative w-[min(100cqw,100cqh)] aspect-square").children(
        h.svg
          .class("absolute inset-0 size-full")
          .attrs({ viewBox: `0 0 ${boardSize} ${boardSize}`, role: "img", "aria-label": options.label })
          .children(
            Paper(h),
            h.g
              .key(finished ? "finished" : "tracing")
              .class(finished && "[transform-box:fill-box] origin-center motion-safe:animate-swirl")
              .children(
                ...options.strokes.map((points, index) =>
                  h.g.key(`lane-${index}`).children(Line(h, points, TraceColors.lane, laneWidth))
                ),
                ...options.strokes.map((points, index) =>
                  h.g.key(`ink-${index}`).children(
                    index < options.stroke
                      ? Line(h, points, colorOf(index), inkWidth)
                      : h.polyline.attrs({
                          points: pointsOf(points),
                          fill: "none",
                          stroke: TraceColors.guide,
                          "stroke-width": "10",
                          "stroke-linecap": "round",
                          "stroke-linejoin": "round",
                          "stroke-dasharray": "0 26",
                          opacity: index === options.stroke ? "0.85" : "0.3"
                        })
                  )
                ),
                current !== undefined && Guide(h, options, current)
              ),
            lastDone !== undefined &&
              Star(h, `pop-${options.stroke}`, lastDone.at(-1) ?? { x: 0.5, y: 0.5 }, 6, 0, options.stroke),
            ...(finished
              ? CheerStars.map(([x, y, delay], index) => Star(h, `cheer-${index}`, { x, y }, 4.2, delay, index))
              : [])
          ),
        Canvas.view(h, {
          width: sceneSize,
          height: sceneSize,
          shapes: [],
          onPointerDown: ({ x, y }) => TraceLettersMessage.PressedBoard({ x: toUnit(x), y: toUnit(y) }),
          onPointerMove: ({ x, y }) =>
            options.pressing ? TraceLettersMessage.MovedPointer({ x: toUnit(x), y: toUnit(y) }) : undefined,
          onPointerUp: TraceLettersMessage.ReleasedBoard()
        })
          .class("absolute inset-0 cursor-pointer touch-none")
          .style({ width: "100%", height: "100%" })
          .attr("aria-hidden", "true")
      )
    )
}
