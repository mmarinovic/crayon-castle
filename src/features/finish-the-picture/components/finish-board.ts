import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { FinishColors } from "../../../constants/finish-picture.ts"
import type { FinishPicture } from "../../../constants/finish-picture.ts"
import { anchorMarks, fillShapes, givenPaths, missingPaths } from "../../../engine/finish-picture.ts"
import type { FinishLevel, FinishPath } from "../../../engine/finish-picture.ts"
import type { Point } from "../../../engine/geometry.ts"

const { boardSize, sceneSize, inkWidth } = AppConfig.finishPicture
const pad = 40
const span = boardSize - pad * 2
const at = (value: number): string => (pad + value * span).toFixed(1)
const pointsOf = (points: ReadonlyArray<Point>): string =>
  points.map((point) => `${at(point.x)},${at(point.y)}`).join(" ")
const toUnit = (value: number): number => ((value / sceneSize) * boardSize - pad) / span

export interface FinishBoardOptions<M> {
  readonly picture: FinishPicture
  readonly guide: FinishLevel
  readonly strokes: ReadonlyArray<ReadonlyArray<Point>>
  readonly pressing: boolean
  readonly solved: boolean
  readonly label: string
  readonly press: (point: Point) => M
  readonly move: (point: Point) => M
  readonly release: M
}

const PathLine = <M>(h: Html.H<M>, key: string, path: FinishPath, attrs: Readonly<Record<string, string>>) =>
  (path.closed ? h.polygon : h.polyline).key(key).attrs({
    points: pointsOf(path.points),
    fill: "none",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    ...attrs
  })

const Guide = <M>(h: Html.H<M>, picture: FinishPicture, guide: FinishLevel) => {
  switch (guide.guide) {
    case "none":
      return null
    case "anchors":
      return h.g.key("anchors").children(
        anchorMarks(picture).map((point, index) =>
          h.circle.key(`anchor-${index}`).attrs({
            cx: at(point.x),
            cy: at(point.y),
            r: "9",
            fill: FinishColors.guide,
            opacity: String(guide.guideOpacity)
          })
        )
      )
    case "dashes":
    case "dots":
      return h.g.key(`guide-${guide.guide}`).children(
        missingPaths(picture).map((path, index) =>
          PathLine(h, `guide-${index}`, path, {
            stroke: FinishColors.guide,
            "stroke-width": guide.guide === "dashes" ? "12" : "11",
            "stroke-dasharray": guide.guide === "dashes" ? "26 20" : "0 22",
            opacity: String(guide.guideOpacity)
          })
        )
      )
  }
}

export const FinishBoard = <M>(h: Html.H<M>, options: FinishBoardOptions<M>) =>
  h.div.class("relative w-[min(100cqw,100cqh)] aspect-square touch-none select-none").children(
    h.svg
      .class("absolute inset-0 size-full border-3 border-ink rounded-4xl shadow-hard-6 bg-white overflow-hidden")
      .attrs({ viewBox: `0 0 ${boardSize} ${boardSize}`, role: "img", "aria-label": options.label })
      .children(
        h.rect.attrs({ x: "0", y: "0", width: String(boardSize), height: String(boardSize), fill: FinishColors.paper }),
        options.solved &&
          h.g
            .key(`fills-${options.picture.id}`)
            .class("[transform-box:fill-box] origin-center motion-safe:animate-swirl")
            .children(
              fillShapes(options.picture).map((shape, index) =>
                h.polygon.key(`fill-${index}`).attrs({
                  points: pointsOf(shape.points),
                  fill: shape.fill,
                  stroke: "none"
                })
              )
            ),
        !options.solved &&
          h.line.key("axis").attrs({
            x1: at(0.5),
            y1: "18",
            x2: at(0.5),
            y2: String(boardSize - 18),
            stroke: FinishColors.axis,
            "stroke-width": "6",
            "stroke-dasharray": "18 16",
            "stroke-linecap": "round"
          }),
        !options.solved && Guide(h, options.picture, options.guide),
        h.g
          .key("given")
          .children(
            givenPaths(options.picture).map((path, index) =>
              PathLine(h, `given-${index}`, path, { stroke: FinishColors.ink, "stroke-width": String(inkWidth) })
            )
          ),
        options.solved &&
          h.g
            .key("closed")
            .children(
              missingPaths(options.picture).map((path, index) =>
                PathLine(h, `closed-${index}`, path, { stroke: FinishColors.ink, "stroke-width": String(inkWidth / 2) })
              )
            ),
        h.g.key("ink").children(
          options.strokes.map((stroke, index) =>
            stroke.length === 1
              ? h.circle.key(`dot-${index}`).attrs({
                  cx: at(stroke[0]?.x ?? 0),
                  cy: at(stroke[0]?.y ?? 0),
                  r: String(inkWidth / 2),
                  fill: options.solved ? FinishColors.ink : FinishColors.pen
                })
              : h.polyline.key(`stroke-${index}`).attrs({
                  points: pointsOf(stroke),
                  fill: "none",
                  stroke: options.solved ? FinishColors.ink : FinishColors.pen,
                  "stroke-width": String(inkWidth),
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round"
                })
          )
        )
      ),
    Canvas.view(h, {
      width: sceneSize,
      height: sceneSize,
      shapes: [],
      onPointerDown: ({ x, y }) => options.press({ x: toUnit(x), y: toUnit(y) }),
      onPointerMove: ({ x, y }) => (options.pressing ? options.move({ x: toUnit(x), y: toUnit(y) }) : undefined),
      onPointerUp: options.release
    })
      .class("absolute inset-0 cursor-crosshair touch-none")
      .style({ width: "100%", height: "100%" })
      .attr("aria-hidden", "true")
  )
