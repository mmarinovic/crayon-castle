import type { Html } from "@effect/ui/html"
import { SnipColors } from "../../../constants/fold-and-snip.ts"
import { compose, matrixAttribute, pathOf } from "../../../engine/fold-and-snip.ts"
import type { Box, CopyFrame, Cut, FoldSpec, Polygon } from "../../../engine/fold-and-snip.ts"

export interface PaperSheetOptions {
  readonly id: string
  readonly spec: FoldSpec
  readonly cuts: ReadonlyArray<Cut>
  readonly paper: string
  readonly frames: ReadonlyArray<CopyFrame>
  readonly box: Box
  readonly folded: boolean
  readonly creases: boolean
  readonly label: string
}

const pointsOf = (polygon: Polygon): string =>
  polygon.map((point) => `${point.x.toFixed(5)},${point.y.toFixed(5)}`).join(" ")

const gridLines = Array.from({ length: 31 }, (_, index) => -1 + index * 0.1)

const Mat = <M>(h: Html.H<M>, box: Box) =>
  h.g.children(
    h.rect.attrs({
      x: String(box.x - box.size),
      y: String(box.y - box.size),
      width: String(box.size * 3),
      height: String(box.size * 3),
      fill: SnipColors.mat
    }),
    h.g
      .attrs({ stroke: SnipColors.matLine, "stroke-width": String(box.size * 0.003) })
      .children(
        gridLines.map((at) =>
          h.g
            .key(at.toFixed(2))
            .children(
              h.line.attrs({ x1: String(at), y1: "-1", x2: String(at), y2: "2" }),
              h.line.attrs({ x1: "-1", y1: String(at), x2: "2", y2: String(at) })
            )
        )
      )
  )

export const PaperSheet = <M>(h: Html.H<M>, options: PaperSheetOptions) => {
  const { id, spec, box } = options
  const piece = `${id}-piece`
  const mask = `${id}-mask`
  const order = options.frames
    .map((frame, index) => ({ frame, index }))
    .filter(({ frame }) => frame.visible)
    .sort((one, other) => one.frame.step - other.frame.step)
  const layer = box.size * 0.012
  return h.svg
    .class("absolute inset-0 size-full select-none")
    .attrs({
      viewBox: `${box.x.toFixed(5)} ${box.y.toFixed(5)} ${box.size.toFixed(5)} ${box.size.toFixed(5)}`,
      role: "img",
      "aria-label": options.label
    })
    .children(
      h.defs.children(
        h.clipPath.attr("id", `${id}-wedge`).children(h.polygon.attr("points", pointsOf(spec.wedge))),
        h.mask.attrs({ id: mask, maskUnits: "userSpaceOnUse", x: "-1", y: "-1", width: "3", height: "3" }).children(
          h.rect.attrs({ x: "-1", y: "-1", width: "3", height: "3", fill: SnipColors.maskKeep }),
          options.cuts.map((cut, index) =>
            h.path.key(String(index)).attrs({
              d: pathOf(cut.rings),
              fill: SnipColors.maskCut,
              "fill-rule": "evenodd",
              stroke: SnipColors.maskCut,
              "stroke-width": String(box.size * 0.004),
              "stroke-linejoin": "round"
            })
          )
        ),
        h.g.attr("id", piece).children(
          h.polygon
            .attrs({
              points: pointsOf(spec.wedge),
              fill: options.paper
            })
            .attr("mask", `url(#${mask})`)
        )
      ),
      Mat(h, box),
      options.folded &&
        [2, 1].map((depth) =>
          h.use
            .key(`layer-${depth}`)
            .attrs({
              href: `#${piece}`,
              transform: `translate(${(layer * depth).toFixed(5)} ${(layer * depth).toFixed(5)})`
            })
            .style({ filter: `brightness(${1 - depth * 0.1})` })
        ),
      order.map(({ frame, index }) =>
        h.g.key(String(index)).children(
          frame.lift > 0.02 &&
            h.use
              .attrs({
                href: `#${piece}`,
                transform: `${matrixAttribute(compose({ a: 1, b: 0, c: 0, d: 1, e: layer * 2 * frame.lift, f: layer * 3 * frame.lift }, frame.matrix))}`
              })
              .style({ filter: "brightness(0)", opacity: String(0.22 * frame.lift) }),
          h.use
            .attrs({ href: `#${piece}`, transform: matrixAttribute(frame.matrix) })
            .style(frame.back ? { filter: "brightness(0.82)" } : {})
        )
      ),
      options.creases &&
        h.g
          .attrs({
            stroke: SnipColors.crease,
            "stroke-width": String(box.size * 0.003),
            "stroke-dasharray": `${box.size * 0.012} ${box.size * 0.01}`
          })
          .children(
            spec.creases.map((line, index) =>
              h.line.key(String(index)).attrs({
                x1: String(line.a.x),
                y1: String(line.a.y),
                x2: String(line.b.x),
                y2: String(line.b.y)
              })
            )
          ),
      options.folded &&
        h.g
          .attrs({
            stroke: SnipColors.fold,
            "stroke-width": String(box.size * 0.008),
            "stroke-dasharray": `${box.size * 0.02} ${box.size * 0.016}`,
            "stroke-linecap": "round"
          })
          .children(
            spec.foldEdges.map((line, index) =>
              h.line.key(String(index)).attrs({
                x1: String(line.a.x),
                y1: String(line.a.y),
                x2: String(line.b.x),
                y2: String(line.b.y)
              })
            )
          )
    )
}
