import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { CelebrationColors, Ink } from "../../../constants/brand.ts"
import { DotColors } from "../../../constants/dot-to-dot.ts"
import type { DotPuzzle } from "../../../constants/dot-to-dot.ts"
import { dotLabel, isComplete, placeLabels, toDotPoints } from "../../../engine/dot-to-dot.ts"
import type { DotLabels, DotPoint } from "../../../engine/dot-to-dot.ts"
import { DotToDotMessage } from "../dot-to-dot-message.ts"
import type { BoardPoint } from "../dot-to-dot-message.ts"

const { boardSize, padding, sceneSize, bigLabelsUpTo, labelFont, labels: labelRules } = AppConfig.dotToDot
const span = boardSize - padding * 2
const at = (value: number): number => padding + value * span
const pointsOf = (dots: ReadonlyArray<DotPoint>): string => dots.map((dot) => `${at(dot.x)},${at(dot.y)}`).join(" ")
const toUnit = (value: number): number => ((value / sceneSize) * boardSize - padding) / span
const fontOf = (count: number): number => (count <= bigLabelsUpTo ? labelFont.big : labelFont.small)

const placed = new Map<string, ReadonlyArray<DotPoint>>()

const labelSpots = (dots: ReadonlyArray<DotPoint>, texts: ReadonlyArray<string>): ReadonlyArray<DotPoint> => {
  const key = [...dots.flatMap((dot) => [dot.x, dot.y]), ...texts].join("|")
  const known = placed.get(key)
  if (known !== undefined) {
    return known
  }
  const spots = placeLabels(dots, texts, { ...labelRules, fontSize: fontOf(dots.length) / span })
  placed.set(key, spots)
  return spots
}

const StarPath = "M0-10l2.4 5.6 6.1.5-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.5z"
const CheerStars = [
  [0.06, 0.1, 0],
  [0.92, 0.08, 180],
  [0.95, 0.55, 360],
  [0.05, 0.6, 520],
  [0.2, 0.95, 700],
  [0.82, 0.94, 860],
  [0.5, 0.02, 1000]
] as const

export interface DotBoardOptions {
  readonly puzzle: DotPuzzle
  readonly dots: ReadonlyArray<DotPoint>
  readonly connected: number
  readonly labels: DotLabels
  readonly alphabet: ReadonlyArray<string>
  readonly pressing: boolean
  readonly pointer: BoardPoint | null
  readonly wrong: number | null
  readonly wiggles: number
  readonly hint: boolean
  readonly label: string
}

const Details = (h: Html.H<DotToDotMessage>, puzzle: DotPuzzle) => [
  ...puzzle.lines.map((line, index) =>
    h.polyline.key(`line-${index}`).attrs({
      points: pointsOf(toDotPoints(line)),
      fill: "none",
      stroke: DotColors.line,
      "stroke-width": "9",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    })
  ),
  ...Array.from({ length: Math.floor(puzzle.spots.length / 3) }, (_, index) => {
    const x = puzzle.spots[index * 3] ?? 0
    const y = puzzle.spots[index * 3 + 1] ?? 0
    const r = puzzle.spots[index * 3 + 2] ?? 0
    const ring = r >= 0.045
    return h.circle.key(`spot-${index}`).attrs({
      cx: String(at(x)),
      cy: String(at(y)),
      r: String(r * span),
      fill: ring ? DotColors.paper : DotColors.dot,
      stroke: DotColors.line,
      "stroke-width": ring ? "9" : "0"
    })
  })
]

const Cheer = (h: Html.H<DotToDotMessage>) =>
  CheerStars.map(([x, y, delay], index) =>
    h.g
      .key(`cheer-${index}`)
      .attr("transform", `translate(${x * boardSize} ${y * boardSize}) scale(3.4)`)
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
  )

const Dot = (
  h: Html.H<DotToDotMessage>,
  options: DotBoardOptions,
  dot: DotPoint,
  index: number,
  spot: DotPoint,
  text: string
) => {
  const done = index < options.connected
  const next = options.hint && index === options.connected
  const wrong = index === options.wrong
  const size = fontOf(options.dots.length)
  return h.g
    .key(wrong ? `dot-${index}-${options.wiggles}` : `dot-${index}`)
    .class(wrong && "[transform-box:fill-box] origin-center motion-safe:animate-swirl")
    .children(
      next &&
        h.circle
          .class("[transform-box:fill-box] origin-center motion-safe:animate-ping")
          .attrs({ cx: String(at(dot.x)), cy: String(at(dot.y)), r: "30", fill: DotColors.next, opacity: "0.55" }),
      h.circle.attrs({
        cx: String(at(dot.x)),
        cy: String(at(dot.y)),
        r: next ? "22" : "14",
        fill: wrong ? DotColors.wrong : done ? DotColors.done : next ? DotColors.next : DotColors.dot,
        stroke: DotColors.line,
        "stroke-width": next || done || wrong ? "6" : "0"
      }),
      h.svgText
        .class("font-display select-none")
        .attrs({
          x: String(at(spot.x)),
          y: String(at(spot.y)),
          "text-anchor": "middle",
          "dominant-baseline": "central",
          "font-size": String(size),
          "font-weight": "800",
          fill: DotColors.label,
          stroke: DotColors.paper,
          "stroke-width": "10",
          "stroke-linejoin": "round",
          "paint-order": "stroke",
          opacity: done ? "0.4" : "1"
        })
        .children(text)
    )
}

export const DotBoard = (h: Html.H<DotToDotMessage>, options: DotBoardOptions) => {
  const complete = isComplete(options.dots, options.connected)
  const joined = options.dots.slice(0, options.connected)
  const last = joined.at(-1)
  const texts = options.dots.map((_, index) => dotLabel(index, options.labels, options.alphabet))
  const spots = labelSpots(options.dots, texts)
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
            complete
              ? h.g
                  .key(`done-${options.puzzle.id}`)
                  .class("[transform-box:fill-box] origin-center motion-safe:animate-swirl")
                  .children(
                    h.polygon.attrs({
                      points: pointsOf(options.dots),
                      fill: options.puzzle.color,
                      stroke: DotColors.line,
                      "stroke-width": "12",
                      "stroke-linejoin": "round"
                    }),
                    ...Details(h, options.puzzle)
                  )
              : h.g.key("playing").children(
                  joined.length > 1 &&
                    h.polyline.attrs({
                      points: pointsOf(joined),
                      fill: "none",
                      stroke: DotColors.line,
                      "stroke-width": "10",
                      "stroke-linecap": "round",
                      "stroke-linejoin": "round"
                    }),
                  options.pressing &&
                    options.pointer !== null &&
                    last !== undefined &&
                    h.line.attrs({
                      x1: String(at(last.x)),
                      y1: String(at(last.y)),
                      x2: String(at(options.pointer.x)),
                      y2: String(at(options.pointer.y)),
                      stroke: DotColors.next,
                      "stroke-width": "10",
                      "stroke-linecap": "round",
                      "stroke-dasharray": "4 22"
                    }),
                  ...options.dots.map((dot, index) =>
                    Dot(h, options, dot, index, spots[index] ?? dot, texts[index] ?? "")
                  )
                ),
            complete && h.g.key(`cheer-${options.puzzle.id}`).children(...Cheer(h))
          ),
        Canvas.view(h, {
          width: sceneSize,
          height: sceneSize,
          shapes: [],
          onPointerDown: ({ x, y }) => DotToDotMessage.PressedBoard({ x: toUnit(x), y: toUnit(y) }),
          onPointerMove: ({ x, y }) =>
            options.pressing ? DotToDotMessage.MovedPointer({ x: toUnit(x), y: toUnit(y) }) : undefined,
          onPointerUp: DotToDotMessage.ReleasedBoard()
        })
          .class("absolute inset-0 cursor-pointer touch-none")
          .style({ width: "100%", height: "100%" })
          .attr("aria-hidden", "true")
      )
    )
}
