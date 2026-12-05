import type { Html } from "@effect/ui/html"
import { DropColors, DropScene, SplatColors } from "../../../constants/paint-drops.ts"
import type { Dot, DropPaint, FrameDrop } from "../../../engine/paint-drops.ts"

export interface TenFrameOptions<M> {
  readonly key: string
  readonly cells: ReadonlyArray<FrameDrop | null>
  readonly label: string
  readonly glowEmpty: boolean
  readonly onEmpty: M | null
  readonly onDrop: M | null
  readonly numbered: boolean
  readonly offset: number
}

const dropShape = "M12 2C16 8 20 12 20 16a8 8 0 0 1-16 0c0-4 4-8 8-14z"

export const DropMark = <M>(h: Html.H<M>, paint: DropPaint, size: string) =>
  h.svg
    .class(size)
    .attrs({ viewBox: "0 0 24 26", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: dropShape,
        fill: DropColors[paint],
        stroke: DropScene.ink,
        "stroke-width": "1.8",
        "stroke-linejoin": "round"
      }),
      h.path.attrs({
        d: "M8.5 16.5a3.5 3.5 0 0 0 3 3",
        fill: "none",
        stroke: DropScene.shine,
        "stroke-width": "1.8",
        "stroke-linecap": "round"
      })
    )

export const TenFrame = <M>(h: Html.H<M>, options: TenFrameOptions<M>) =>
  h.div
    .key(options.key)
    .class(
      "grid grid-cols-5 gap-[clamp(4px,1.2vmin,10px)] w-full p-[clamp(6px,1.4vmin,12px)] border-4 border-ink rounded-4xl bg-card shadow-hard-5 compact:shadow-hard-3"
    )
    .attrs({ role: "img", "aria-label": options.label })
    .children(
      options.cells.map((cell, index) => {
        const firstEmpty = cell === null && options.cells.indexOf(null) === index
        const message = cell === null ? options.onEmpty : cell.removable ? options.onDrop : null
        return h.button
          .key(`cell-${index}`)
          .class(
            "relative grid place-items-center aspect-square min-w-0 border-3 border-ink/25 rounded-2xl bg-bg transition-transform duration-150 active:scale-95 motion-reduce:transition-none",
            cell !== null && "border-ink/40",
            options.glowEmpty && firstEmpty && "border-sun bg-butter motion-safe:animate-pulse",
            message === null && "cursor-default"
          )
          .attrs({ type: "button", tabindex: "-1", "aria-hidden": "true" })
          .on("click", () => message ?? undefined)
          .children(
            cell !== null &&
              h.span
                .key(cell.fresh ? `drop-fresh-${index}` : `drop-${index}`)
                .class(
                  "relative grid place-items-center size-[86%]",
                  cell.fresh && "motion-safe:animate-swirl",
                  cell.soaked && "opacity-30 grayscale"
                )
                .children(
                  DropMark(h, cell.paint, "size-full"),
                  options.numbered &&
                    h.span
                      .class(
                        "absolute bottom-[10%] font-display text-[clamp(0.8rem,2.6vmin,1.2rem)] leading-none text-white [text-shadow:0_1px_0_#2a2350,0_-1px_0_#2a2350,1px_0_0_#2a2350,-1px_0_0_#2a2350]"
                      )
                      .children(String(options.offset + index + 1))
                ),
            cell !== null &&
              cell.soaked &&
              h.span.class("absolute inset-[12%] grid place-items-center").children(
                h.svg
                  .class("size-full")
                  .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
                  .children(
                    h.path.attrs({
                      d: "M5 5l14 14 M19 5L5 19",
                      stroke: DropScene.ink,
                      "stroke-width": "2.6",
                      "stroke-linecap": "round"
                    })
                  )
              )
          )
      })
    )

const splatPath = (seed: number): string => {
  const points = Array.from({ length: 14 }, (_, index) => {
    const angle = (index / 14) * Math.PI * 2
    const wobble =
      index % 2 === 0 ? 0.92 + (((seed + index * 5) % 7) / 7) * 0.1 : 0.78 + (((seed * 3 + index) % 5) / 5) * 0.08
    return { x: 50 + Math.cos(angle) * 46 * wobble, y: 50 + Math.sin(angle) * 46 * wobble }
  })
  const first = points[0] ?? { x: 96, y: 50 }
  const last = points.at(-1) ?? first
  const start = { x: (last.x + first.x) / 2, y: (last.y + first.y) / 2 }
  const segments = points.map((point, index) => {
    const next = points[(index + 1) % points.length] ?? first
    return `Q${point.x.toFixed(1)} ${point.y.toFixed(1)} ${((point.x + next.x) / 2).toFixed(1)} ${((point.y + next.y) / 2).toFixed(1)}`
  })
  return `M${start.x.toFixed(1)} ${start.y.toFixed(1)} ${segments.join(" ")} Z`
}

export interface SplatOptions {
  readonly paint: DropPaint
  readonly dots: ReadonlyArray<Dot>
  readonly covered: boolean
  readonly seed: number
}

export const Splat = <M>(h: Html.H<M>, options: SplatOptions) =>
  h.svg
    .class("block size-full")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: splatPath(options.seed),
        fill: options.covered ? DropScene.cloud : SplatColors[options.paint],
        stroke: DropScene.ink,
        "stroke-width": "2.4",
        "stroke-linejoin": "round"
      }),
      options.covered
        ? h.g.children(
            h.path.attrs({
              d: "M30 60a10 10 0 0 1 4-18a14 14 0 0 1 26-6a12 12 0 0 1 16 14a9 9 0 0 1-2 10z",
              fill: DropScene.frame,
              stroke: DropScene.cloudEdge,
              "stroke-width": "2.4",
              "stroke-linejoin": "round"
            }),
            h.svgText
              .class("font-display")
              .attrs({ x: "53", y: "58", "text-anchor": "middle", "font-size": "16", fill: DropScene.ink })
              .children("?")
          )
        : h.g.children(
            options.dots.map((dot, index) =>
              h.g.key(`dot-${index}`).children(
                h.circle.attrs({
                  cx: (dot.x * 100).toFixed(1),
                  cy: (dot.y * 100).toFixed(1),
                  r: "6.6",
                  fill: DropColors[options.paint],
                  stroke: DropScene.ink,
                  "stroke-width": "1.6"
                }),
                h.circle.attrs({
                  cx: (dot.x * 100 - 2).toFixed(1),
                  cy: (dot.y * 100 - 2).toFixed(1),
                  r: "1.8",
                  fill: DropScene.shine
                })
              )
            )
          )
    )

export const MiniDots = <M>(h: Html.H<M>, count: number) =>
  h.span
    .class("grid grid-cols-5 gap-[3px]")
    .attr("aria-hidden", "true")
    .children(
      Array.from({ length: count > 10 ? 0 : 10 }, (_, index) =>
        h.span
          .key(`mini-${index}`)
          .class("size-2.5 rounded-full border-2 border-ink", index < count ? "bg-ink" : "bg-transparent border-ink/25")
      )
    )
