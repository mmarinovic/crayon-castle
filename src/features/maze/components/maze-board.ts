import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { MazeColors } from "../../../constants/maze.ts"
import { starPath } from "../../../components/game-kit/star-path.ts"
import { cellCenter, mazeWalls, trailTip } from "../../../engine/maze.ts"
import type { Maze, MazePoint } from "../../../engine/maze.ts"

const { boardSize, sceneSize, margin } = AppConfig.maze

export interface MazeBoardOptions<M> {
  readonly maze: Maze
  readonly trail: ReadonlyArray<number>
  readonly ink: string
  readonly pressing: boolean
  readonly done: boolean
  readonly knock: number | null
  readonly label: string
  readonly press: (point: MazePoint) => M
  readonly move: (point: MazePoint) => M
  readonly release: M
}

export const MazeBoard = <M>(h: Html.H<M>, options: MazeBoardOptions<M>) => {
  const { maze } = options
  const cell = boardSize / maze.columns
  const width = boardSize
  const height = cell * maze.rows
  const pad = margin * boardSize
  const fullWidth = width + pad * 2
  const fullHeight = height + pad * 2
  const sceneHeight = (sceneSize * fullHeight) / fullWidth
  const toUnit = (x: number, y: number): MazePoint => ({
    x: ((x / sceneSize) * fullWidth - pad) / width,
    y: ((y / sceneHeight) * fullHeight - pad) / height
  })
  const px = (point: MazePoint) => ({ x: point.x * width, y: point.y * height })
  const startCenter = px(cellCenter(maze, maze.start))
  const exitCenter = px(cellCenter(maze, maze.exit))
  const wall = Math.min(26, Math.max(10, cell * 0.12))
  const trailWidth = Math.max(18, cell * 0.36)
  const points = [
    { x: -pad * 0.6, y: startCenter.y },
    ...options.trail.map((step) => px(cellCenter(maze, step))),
    ...(options.done ? [{ x: width + pad * 0.6, y: exitCenter.y }] : [])
  ]
  const tip = px(cellCenter(maze, trailTip(maze, options.trail)))
  const marker = Math.min(cell * 0.3, 70)
  return h.div
    .class("relative w-full max-h-full touch-none select-none")
    .style({
      aspectRatio: `${fullWidth} / ${fullHeight}`,
      width: `min(100cqw, calc(100cqh * ${fullWidth / fullHeight}))`
    })
    .children(
      h.svg
        .class("absolute inset-0 size-full border-3 border-ink rounded-4xl shadow-hard-6 overflow-hidden")
        .attrs({
          viewBox: `${-pad} ${-pad} ${fullWidth} ${fullHeight}`,
          role: "img",
          "aria-label": options.label
        })
        .children(
          h.rect.attrs({
            x: String(-pad),
            y: String(-pad),
            width: String(fullWidth),
            height: String(fullHeight),
            fill: MazeColors.paper
          }),
          h.rect.attrs({ x: "0", y: "0", width: String(width), height: String(height), fill: MazeColors.floor }),
          h.polyline.key("trail").attrs({
            points: points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" "),
            fill: "none",
            stroke: options.ink,
            "stroke-width": String(trailWidth),
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          }),
          h.g.key("walls").children(
            mazeWalls(maze).map((line, index) =>
              h.line.key(`wall-${index}`).attrs({
                x1: String(line.x1 * cell),
                y1: String(line.y1 * cell),
                x2: String(line.x2 * cell),
                y2: String(line.y2 * cell),
                stroke: MazeColors.wall,
                "stroke-width": String(wall),
                "stroke-linecap": "round"
              })
            )
          ),
          options.trail.length === 0 &&
            h.circle
              .key("start-ping")
              .class("[transform-box:fill-box] origin-center motion-safe:animate-ping")
              .attrs({
                cx: String(startCenter.x),
                cy: String(startCenter.y),
                r: String(marker),
                fill: MazeColors.start,
                opacity: "0.45"
              }),
          h.circle.key("start").attrs({
            cx: String(startCenter.x),
            cy: String(startCenter.y),
            r: String(marker * 0.8),
            fill: MazeColors.start,
            stroke: MazeColors.wall,
            "stroke-width": "6"
          }),
          h.path
            .key(options.done ? "exit-done" : "exit")
            .class(
              "[transform-box:fill-box] origin-center",
              options.done ? "motion-safe:animate-swirl" : "motion-safe:animate-pulse"
            )
            .attrs({
              d: starPath(exitCenter.x, exitCenter.y, marker * 1.15),
              fill: MazeColors.exit,
              stroke: MazeColors.wall,
              "stroke-width": "6",
              "stroke-linejoin": "round"
            }),
          options.trail.length > 0 &&
            !options.done &&
            h.circle.key("pen").attrs({
              cx: String(tip.x),
              cy: String(tip.y),
              r: String(trailWidth * 0.75),
              fill: options.ink,
              stroke: MazeColors.wall,
              "stroke-width": "6"
            }),
          options.knock !== null &&
            h.circle
              .key(`knock-${options.knock}`)
              .class("[transform-box:fill-box] origin-center motion-safe:animate-swirl")
              .attrs({
                cx: String(tip.x),
                cy: String(tip.y),
                r: String(cell * 0.38),
                fill: MazeColors.bump,
                opacity: "0.55"
              })
        ),
      Canvas.view(h, {
        width: sceneSize,
        height: sceneHeight,
        shapes: [],
        onPointerDown: ({ x, y }) => options.press(toUnit(x, y)),
        onPointerMove: ({ x, y }) => (options.pressing ? options.move(toUnit(x, y)) : undefined),
        onPointerUp: options.release
      })
        .class("absolute inset-0 cursor-pointer touch-none")
        .style({ width: "100%", height: "100%" })
        .attr("aria-hidden", "true")
    )
}
