import type { View } from "@effect/ui"
import { Canvas } from "@effect/ui/html"
import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { GridColors } from "../../../constants/grid-copy.ts"
import { segmentEnds } from "../../../engine/grid-copy.ts"
import type { GridCell, LatticePoint } from "../../../engine/grid-copy.ts"

const { boardSize, sceneSize } = AppConfig.gridCopy
const Rows = "ABCDEF"

export interface GridSheetOptions {
  readonly size: number
  readonly lines: ReadonlyArray<string>
  readonly color: string
  readonly cell: GridCell | null
  readonly labels: boolean
  readonly solved: boolean
  readonly label: string
}

export interface GridBoardOptions<M> extends GridSheetOptions {
  readonly wrong: string | null
  readonly anchor: LatticePoint | null
  readonly press: (point: { readonly x: number; readonly y: number }) => M
  readonly move: (point: { readonly x: number; readonly y: number }) => M
  readonly release: M
}

const margin = (labels: boolean) => (labels ? 110 : 50)

const layout = (size: number, labels: boolean) => {
  const start = margin(labels)
  const step = (boardSize - start - 50) / size
  return { start, step, at: (value: number) => start + value * step }
}

const Sheet = <M>(h: Html.H<M>, options: GridSheetOptions & { readonly extra: ReadonlyArray<View.Input<M>> }) => {
  const { start, step, at } = layout(options.size, options.labels)
  const lattice = Array.from({ length: options.size + 1 }, (_, index) => index)
  const end = at(options.size)
  return h.svg
    .class("absolute inset-0 size-full border-3 border-ink rounded-3xl shadow-hard-4 overflow-hidden")
    .attrs({ viewBox: `0 0 ${boardSize} ${boardSize}`, role: "img", "aria-label": options.label })
    .children(
      h.rect.attrs({
        x: "0",
        y: "0",
        width: String(boardSize),
        height: String(boardSize),
        fill: options.solved ? GridColors.done : GridColors.paper
      }),
      options.cell !== null &&
        h.rect.key(`cell-${options.cell.column}-${options.cell.row}`).attrs({
          x: String(at(options.cell.column)),
          y: String(at(options.cell.row)),
          width: String(step),
          height: String(step),
          fill: GridColors.current
        }),
      h.g.key("grid").children(
        lattice.flatMap((index) => [
          h.line.key(`v-${index}`).attrs({
            x1: String(at(index)),
            y1: String(start),
            x2: String(at(index)),
            y2: String(end),
            stroke: GridColors.grid,
            "stroke-width": "6"
          }),
          h.line.key(`h-${index}`).attrs({
            x1: String(start),
            y1: String(at(index)),
            x2: String(end),
            y2: String(at(index)),
            stroke: GridColors.grid,
            "stroke-width": "6"
          })
        ])
      ),
      options.labels &&
        h.g.key("labels").children(
          lattice.slice(0, -1).flatMap((index) => [
            h.svgText
              .key(`column-${index}`)
              .class("font-display select-none")
              .attrs({
                x: String(at(index + 0.5)),
                y: String(start - 26),
                "text-anchor": "middle",
                "font-size": "52",
                "font-weight": "800",
                fill: GridColors.label
              })
              .children(String(index + 1)),
            h.svgText
              .key(`row-${index}`)
              .class("font-display select-none")
              .attrs({
                x: String(start - 34),
                y: String(at(index + 0.5) + 18),
                "text-anchor": "middle",
                "font-size": "52",
                "font-weight": "800",
                fill: GridColors.label
              })
              .children(Rows[index] ?? "")
          ])
        ),
      h.g
        .key("dots")
        .children(
          lattice.flatMap((y) =>
            lattice.map((x) =>
              h.circle
                .key(`dot-${x}-${y}`)
                .attrs({ cx: String(at(x)), cy: String(at(y)), r: "9", fill: GridColors.dot })
            )
          )
        ),
      h.g.key("lines").children(
        options.lines.map((key) => {
          const [a, b] = segmentEnds(key)
          return h.line.key(`line-${key}`).attrs({
            x1: String(at(a.x)),
            y1: String(at(a.y)),
            x2: String(at(b.x)),
            y2: String(at(b.y)),
            stroke: options.color,
            "stroke-width": String(Math.max(16, step * 0.12)),
            "stroke-linecap": "round"
          })
        })
      ),
      ...options.extra
    )
}

export const GridModel = <M>(h: Html.H<M>, options: GridSheetOptions) =>
  h.div.class("relative w-full aspect-square").children(Sheet(h, { ...options, extra: [] }))

export const GridBoard = <M>(h: Html.H<M>, options: GridBoardOptions<M>) => {
  const { start, at } = layout(options.size, options.labels)
  const span = at(options.size) - start
  const toUnit = (value: number) => ((value / sceneSize) * boardSize - start) / span
  const wrong = options.wrong === null ? null : segmentEnds(options.wrong)
  return h.div.class("relative w-[min(100cqw,100cqh)] aspect-square touch-none select-none").children(
    Sheet(h, {
      ...options,
      extra: [
        wrong !== null &&
          h.line.key(`wrong-${options.wrong}`).attrs({
            x1: String(at(wrong[0].x)),
            y1: String(at(wrong[0].y)),
            x2: String(at(wrong[1].x)),
            y2: String(at(wrong[1].y)),
            stroke: GridColors.wrong,
            "stroke-width": "18",
            "stroke-linecap": "round",
            "stroke-dasharray": "4 30"
          }),
        options.anchor !== null &&
          h.circle.key("anchor").attrs({
            cx: String(at(options.anchor.x)),
            cy: String(at(options.anchor.y)),
            r: "24",
            fill: GridColors.anchor,
            stroke: GridColors.ink,
            "stroke-width": "6"
          })
      ]
    }),
    Canvas.view(h, {
      width: sceneSize,
      height: sceneSize,
      shapes: [],
      onPointerDown: ({ x, y }) => options.press({ x: toUnit(x), y: toUnit(y) }),
      onPointerMove: ({ x, y }) => (options.anchor !== null ? options.move({ x: toUnit(x), y: toUnit(y) }) : undefined),
      onPointerUp: options.release
    })
      .class("absolute inset-0 cursor-crosshair touch-none")
      .style({ width: "100%", height: "100%" })
      .attr("aria-hidden", "true")
  )
}
