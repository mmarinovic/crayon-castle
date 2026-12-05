import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { SnipColors } from "../../../constants/fold-and-snip.ts"
import { pathOf } from "../../../engine/fold-and-snip.ts"
import type { Box, CopyFrame, Cut, FoldSpec, Point } from "../../../engine/fold-and-snip.ts"
import { FoldAndSnipMessage } from "../fold-and-snip-message.ts"
import type { Falling } from "../fold-and-snip-message.ts"
import { PaperSheet } from "./paper-sheet.ts"

const sceneSize = AppConfig.foldAndSnip.sceneSize

export interface SnipBoardOptions {
  readonly spec: FoldSpec
  readonly cuts: ReadonlyArray<Cut>
  readonly paper: string
  readonly frames: ReadonlyArray<CopyFrame>
  readonly box: Box
  readonly snipping: boolean
  readonly open: boolean
  readonly stroke: ReadonlyArray<Point>
  readonly pressing: boolean
  readonly falling: ReadonlyArray<Falling>
  readonly label: string
}

const Scissors = (h: Html.H<FoldAndSnipMessage>, at: Point, angle: number, scale: number, open: number) =>
  h.g
    .attr(
      "transform",
      `translate(${at.x.toFixed(5)} ${at.y.toFixed(5)}) rotate(${((angle * 180) / Math.PI).toFixed(1)}) scale(${scale.toFixed(6)})`
    )
    .attr("pointer-events", "none")
    .children(
      [-1, 1].map((side) =>
        h.g
          .key(String(side))
          .attr("transform", `rotate(${(side * open).toFixed(1)})`)
          .children(
            h.path.attrs({
              d: `M0 ${side * -7}L104 ${side * 1}L0 ${side * 7}Z`,
              fill: SnipColors.blade,
              stroke: SnipColors.bladeEdge,
              "stroke-width": "4",
              "stroke-linejoin": "round"
            }),
            h.circle.attrs({
              cx: "-42",
              cy: String(side * 24),
              r: "20",
              fill: "none",
              stroke: SnipColors.handle,
              "stroke-width": "12"
            }),
            h.path.attrs({
              d: `M0 0L-26 ${side * 15}`,
              stroke: SnipColors.handleDark,
              "stroke-width": "12",
              "stroke-linecap": "round"
            })
          )
      ),
      h.circle.attrs({ r: "8", fill: SnipColors.rivet, stroke: SnipColors.stroke, "stroke-width": "3" })
    )

export const SnipBoard = (h: Html.H<FoldAndSnipMessage>, options: SnipBoardOptions) => {
  const { box } = options
  const toSheet = (x: number, y: number) => ({
    x: box.x + (x / sceneSize) * box.size,
    y: box.y + (y / sceneSize) * box.size
  })
  const last = options.stroke.at(-1)
  const before = options.stroke.at(-4) ?? options.stroke[0]
  const angle = last !== undefined && before !== undefined ? Math.atan2(last.y - before.y, last.x - before.x) : 0
  return h.div
    .class(
      "relative w-[min(100cqw-8px,100cqh-8px)] aspect-square max-w-full overflow-hidden border-3 border-ink rounded-4xl shadow-hard-6"
    )
    .attr("data-board", "")
    .children(
      PaperSheet(h, {
        id: "fs-board",
        spec: options.spec,
        cuts: options.cuts,
        paper: options.paper,
        frames: options.frames,
        box,
        folded: options.snipping,
        creases: options.open,
        label: options.label
      }).children(
        h.g.attr("clip-path", "url(#fs-board-wedge)").children(
          options.falling.map((piece) =>
            h.path
              .key(String(piece.id))
              .class(
                "[transform-box:fill-box] origin-center transition-[translate,rotate,opacity] duration-900 ease-in translate-y-[120%] rotate-[28deg] opacity-0 starting:translate-y-0 starting:rotate-0 starting:opacity-100 motion-reduce:transition-none"
              )
              .attrs({
                d: pathOf(piece.cut.rings),
                fill: options.paper,
                "fill-rule": "evenodd",
                stroke: SnipColors.shade,
                "stroke-width": String(box.size * 0.003)
              })
          )
        ),
        options.stroke.length > 1 &&
          h.polyline.attrs({
            points: options.stroke.map((point) => `${point.x.toFixed(5)},${point.y.toFixed(5)}`).join(" "),
            fill: "none",
            stroke: SnipColors.stroke,
            "stroke-width": String(box.size * 0.007),
            "stroke-dasharray": `${box.size * 0.018} ${box.size * 0.012}`,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          }),
        options.pressing &&
          last !== undefined &&
          Scissors(h, last, angle, box.size * 0.0011, options.stroke.length % 2 === 0 ? 14 : 5)
      ),
      options.snipping &&
        Canvas.view(h, {
          width: sceneSize,
          height: sceneSize,
          shapes: [],
          onPointerDown: ({ x, y }) => {
            const point = toSheet(x, y)
            return FoldAndSnipMessage.PressedPaper(point)
          },
          onPointerMove: ({ x, y }) => (options.pressing ? FoldAndSnipMessage.MovedPointer(toSheet(x, y)) : undefined),
          onPointerUp: FoldAndSnipMessage.ReleasedPaper()
        })
          .class("absolute inset-0 cursor-crosshair touch-none")
          .style({ width: "100%", height: "100%" })
          .attr("aria-hidden", "true")
    )
}
