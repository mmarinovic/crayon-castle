import type { Html } from "@effect/ui/html"
import { GardenColors as G } from "../../../constants/treasure-map.ts"
import { cellOf, gateCol, turnedSize } from "../../../engine/treasure-map.ts"
import type { Garden, MapStyle, ThingKind, Turn } from "../../../engine/treasure-map.ts"
import { Chest, Cross, Footprints, GateArch, NotHere, ThingPicture, ThingSymbol } from "./garden-art.ts"
import { Ink } from "../../../constants/brand.ts"

const Cell = 100
const GardenPad = { side: 22, top: 58, bottom: 66 }
const MapPad = { side: 26, top: 26, bottom: 62 }

export interface GardenSize {
  readonly width: number
  readonly height: number
}

export const gardenSize = (garden: Pick<Garden, "cols" | "rows">): GardenSize => ({
  width: garden.cols * Cell + GardenPad.side * 2,
  height: garden.rows * Cell + GardenPad.top + GardenPad.bottom
})

const mapSize = (garden: Pick<Garden, "cols" | "rows">): GardenSize => ({
  width: garden.cols * Cell + MapPad.side * 2,
  height: garden.rows * Cell + MapPad.top + MapPad.bottom
})

const gardenCenter = (garden: Garden, index: number) => {
  const { col, row } = cellOf(garden, index)
  return { x: GardenPad.side + col * Cell + Cell / 2, y: GardenPad.top + row * Cell + Cell / 2 }
}

const mapCenter = (garden: Garden, index: number) => {
  const { col, row } = cellOf(garden, index)
  return { x: MapPad.side + col * Cell + Cell / 2, y: MapPad.top + row * Cell + Cell / 2 }
}

const pct = (value: number, total: number): string => `${((value / total) * 100).toFixed(3)}%`

export interface GardenView<M> {
  readonly garden: Garden
  readonly label: string
  readonly cellLabel: (index: number) => string
  readonly onCell: (index: number) => M
  readonly enabled: boolean
  readonly picks: ReadonlyArray<number>
  readonly walked: ReadonlyArray<number>
  readonly glow: ReadonlyArray<number>
  readonly point: number | null
  readonly chest: { readonly cell: number; readonly open: boolean } | null
  readonly keyPrefix: string
}

const Wall = <M>(h: Html.H<M>, size: GardenSize, garden: Garden) => {
  const merlons = Math.floor(size.width / 44)
  const gateX = GardenPad.side + gateCol(garden) * Cell + Cell / 2
  return h.g.children(
    h.rect.attrs({
      x: "3",
      y: "16",
      width: String(size.width - 6),
      height: String(size.height - 19),
      rx: "18",
      fill: G.wall,
      stroke: Ink,
      "stroke-width": "5"
    }),
    Array.from({ length: merlons }, (_, index) =>
      h.rect.attrs({
        x: String(14 + index * ((size.width - 28) / merlons) + 4),
        y: "4",
        width: String((size.width - 28) / merlons - 12),
        height: "22",
        rx: "4",
        fill: G.wall,
        stroke: Ink,
        "stroke-width": "4"
      })
    ),
    [0, 1].map((side) =>
      h.g.key(`turret-${side}`).children(
        h.circle.attrs({
          cx: side === 0 ? "26" : String(size.width - 26),
          cy: "30",
          r: "24",
          fill: G.wallDark,
          stroke: Ink,
          "stroke-width": "4"
        }),
        h.circle.attrs({
          cx: side === 0 ? "26" : String(size.width - 26),
          cy: "30",
          r: "13",
          fill: G.roof,
          stroke: Ink,
          "stroke-width": "3"
        })
      )
    ),
    h.rect.attrs({
      x: String(gateX - 44),
      y: String(size.height - GardenPad.bottom - 2),
      width: "88",
      height: String(GardenPad.bottom - 6),
      fill: G.path
    }),
    GateArch(h, "gate", gateX, size.height - GardenPad.bottom / 2 - 2, 1.05)
  )
}

export const GardenBoard = <M>(h: Html.H<M>, view: GardenView<M>) => {
  const { garden } = view
  const size = gardenSize(garden)
  const cells = garden.things.map((_, index) => index)
  return h.div.class("relative size-full").children(
    h.svg
      .class("block size-full")
      .attrs({ viewBox: `0 0 ${size.width} ${size.height}`, role: "img", "aria-label": view.label })
      .children(
        Wall(h, size, garden),
        h.rect.attrs({
          x: String(GardenPad.side),
          y: String(GardenPad.top),
          width: String(garden.cols * Cell),
          height: String(garden.rows * Cell),
          fill: G.grass,
          stroke: Ink,
          "stroke-width": "4"
        }),
        cells.map((index) => {
          const { col, row } = cellOf(garden, index)
          return (col + row) % 2 === 1
            ? h.rect.key(`checker-${index}`).attrs({
                x: String(GardenPad.side + col * Cell),
                y: String(GardenPad.top + row * Cell),
                width: String(Cell),
                height: String(Cell),
                fill: G.grassDark
              })
            : null
        }),
        view.walked.map((index, step) => {
          const c = gardenCenter(garden, index)
          return Footprints(h, `${view.keyPrefix}-walk-${step}`, c.x, c.y)
        }),
        cells.map((index) => {
          const kind: ThingKind | null = garden.things[index] ?? null
          const c = gardenCenter(garden, index)
          return kind === null ? null : ThingPicture(h, kind, `thing-${index}-${kind}`, c.x, c.y, 1)
        }),
        view.glow.map((index) => {
          const { col, row } = cellOf(garden, index)
          return h.rect
            .key(`${view.keyPrefix}-glow-${index}`)
            .class("motion-safe:animate-pulse")
            .attrs({
              x: String(GardenPad.side + col * Cell + 5),
              y: String(GardenPad.top + row * Cell + 5),
              width: String(Cell - 10),
              height: String(Cell - 10),
              rx: "16",
              fill: G.glow,
              "fill-opacity": "0.35",
              stroke: G.glow,
              "stroke-width": "7"
            })
        }),
        view.picks.map((index) => {
          const c = gardenCenter(garden, index)
          return h.g
            .key(`${view.keyPrefix}-pick-${index}`)
            .class("motion-safe:animate-swirl")
            .children(NotHere(h, "sprout", c.x, c.y))
        }),
        view.chest !== null &&
          (() => {
            const c = gardenCenter(garden, view.chest.cell)
            return h.g
              .key(`${view.keyPrefix}-chest-${view.chest.cell}-${view.chest.open}`)
              .class("motion-safe:animate-swirl")
              .children(Chest(h, "chest", c.x, c.y + 6, 0.85, view.chest.open))
          })(),
        view.point !== null &&
          (() => {
            const c = gardenCenter(garden, view.point)
            return h.g
              .key(`${view.keyPrefix}-point-${view.point}`)
              .attr("transform", `translate(${c.x} ${c.y - 30})`)
              .children(
                h.g.class("motion-safe:animate-bounce").children(
                  h.path.attrs({
                    d: "M0 0L-16 -22H-7V-44H7V-22H16z",
                    fill: G.glow,
                    stroke: Ink,
                    "stroke-width": "4",
                    "stroke-linejoin": "round"
                  })
                )
              )
          })()
      ),
    cells.map((index) => {
      const { col, row } = cellOf(garden, index)
      return h.button
        .key(`${view.keyPrefix}-cell-${index}`)
        .class(
          "absolute rounded-2xl bg-transparent focus-visible:outline-4 focus-visible:outline-sky active:bg-white/25 transition-colors duration-150 motion-reduce:transition-none",
          view.enabled ? "cursor-pointer" : "pointer-events-none"
        )
        .style({
          left: pct(GardenPad.side + col * Cell, size.width),
          top: pct(GardenPad.top + row * Cell, size.height),
          width: pct(Cell, size.width),
          height: pct(Cell, size.height)
        })
        .attrs({ type: "button", "aria-label": view.cellLabel(index), "data-cell": String(index) })
        .disabled(!view.enabled)
        .on("click", view.onCell(index))
    })
  )
}

export interface MapView<M> {
  readonly garden: Garden
  readonly style: MapStyle
  readonly turn: Turn
  readonly label: string
  readonly path: ReadonlyArray<number>
  readonly cross: number | null
  readonly glow: ReadonlyArray<number>
  readonly gateGlow: boolean
  readonly cellLabel: (index: number) => string
  readonly onCell: ((index: number) => M) | null
  readonly keyPrefix: string
}

export const turnedMapSize = (garden: Pick<Garden, "cols" | "rows">, turn: Turn): GardenSize => {
  const size = mapSize(garden)
  return turn % 2 === 0 ? size : { width: size.height, height: size.width }
}

export const MapBoard = <M>(h: Html.H<M>, view: MapView<M>) => {
  const { garden } = view
  const size = mapSize(garden)
  const outer = turnedMapSize(garden, view.turn)
  const cells = garden.things.map((_, index) => index)
  const gateX = MapPad.side + gateCol(garden) * Cell + Cell / 2
  const gateY = size.height - MapPad.bottom / 2 - 4
  const trail =
    view.path.length > 1 ? [{ x: gateX, y: gateY - 10 }, ...view.path.map((index) => mapCenter(garden, index))] : []
  const lined = turnedSize(garden, view.turn)
  const onCell = view.onCell
  return h.div
    .class("relative size-full")
    .attrs({ "data-turn": String(view.turn), "data-map-cols": String(lined.cols) })
    .children(
      h.div
        .class("absolute transition-transform duration-500 motion-reduce:transition-none")
        .style({
          left: pct((outer.width - size.width) / 2, outer.width),
          top: pct((outer.height - size.height) / 2, outer.height),
          width: pct(size.width, outer.width),
          height: pct(size.height, outer.height),
          transform: `rotate(${view.turn * 90}deg)`
        })
        .children(
          h.svg
            .class("block size-full overflow-visible")
            .attrs({ viewBox: `0 0 ${size.width} ${size.height}`, role: "img", "aria-label": view.label })
            .children(
              h.path.attrs({
                d: `M14 6 H${size.width - 20} L${size.width - 6} 18 V${size.height - 26} L${size.width - 16} ${size.height - 6} H22 L6 ${size.height - 18} V20 z`,
                fill: G.parchment,
                stroke: Ink,
                "stroke-width": "5",
                "stroke-linejoin": "round"
              }),
              h.rect.attrs({
                x: String(MapPad.side - 8),
                y: String(MapPad.top - 8),
                width: String(garden.cols * Cell + 16),
                height: String(garden.rows * Cell + 16),
                rx: "10",
                fill: G.parchmentDark,
                stroke: G.parchmentLine,
                "stroke-width": "4"
              }),
              Array.from({ length: garden.cols - 1 }, (_, index) =>
                h.path.key(`vline-${index}`).attrs({
                  d: `M${MapPad.side + (index + 1) * Cell} ${MapPad.top} V${MapPad.top + garden.rows * Cell}`,
                  stroke: G.parchmentLine,
                  "stroke-width": "3",
                  "stroke-dasharray": "8 10"
                })
              ),
              Array.from({ length: garden.rows - 1 }, (_, index) =>
                h.path.key(`hline-${index}`).attrs({
                  d: `M${MapPad.side} ${MapPad.top + (index + 1) * Cell} H${MapPad.side + garden.cols * Cell}`,
                  stroke: G.parchmentLine,
                  "stroke-width": "3",
                  "stroke-dasharray": "8 10"
                })
              ),
              view.glow.map((index) => {
                const { col, row } = cellOf(garden, index)
                return h.rect
                  .key(`${view.keyPrefix}-mglow-${index}`)
                  .class("motion-safe:animate-pulse")
                  .attrs({
                    x: String(MapPad.side + col * Cell + 6),
                    y: String(MapPad.top + row * Cell + 6),
                    width: String(Cell - 12),
                    height: String(Cell - 12),
                    rx: "14",
                    fill: G.glow,
                    "fill-opacity": "0.4",
                    stroke: G.glow,
                    "stroke-width": "6"
                  })
              }),
              cells.map((index) => {
                const kind: ThingKind | null = garden.things[index] ?? null
                const c = mapCenter(garden, index)
                return kind === null
                  ? null
                  : view.style === "picture"
                    ? ThingPicture(h, kind, `mthing-${index}-${kind}`, c.x, c.y, 0.86)
                    : ThingSymbol(h, kind, `msym-${index}-${kind}`, c.x, c.y, 1)
              }),
              trail.length > 0 &&
                h.polyline.key(`${view.keyPrefix}-trail`).attrs({
                  points: trail.map((point) => `${point.x},${point.y}`).join(" "),
                  fill: "none",
                  stroke: G.trail,
                  "stroke-width": "10",
                  "stroke-linecap": "round",
                  "stroke-linejoin": "round",
                  "stroke-dasharray": "0.1 22"
                }),
              view.gateGlow &&
                h.circle
                  .key(`${view.keyPrefix}-gate-glow`)
                  .class("motion-safe:animate-pulse")
                  .attrs({
                    cx: String(gateX),
                    cy: String(gateY),
                    r: "40",
                    fill: G.glow,
                    "fill-opacity": "0.55"
                  }),
              GateArch(h, "mgate", gateX, gateY, 0.8),
              view.cross !== null &&
                (() => {
                  const c = mapCenter(garden, view.cross)
                  return h.g
                    .key(`${view.keyPrefix}-cross-${view.cross}`)
                    .class("motion-safe:animate-swirl")
                    .children(
                      Cross(h, "x", c.x, c.y, view.style === "picture" && garden.things[view.cross] !== null ? 0.8 : 1)
                    )
                })()
            ),
          onCell !== null &&
            cells.map((index) => {
              const { col, row } = cellOf(garden, index)
              return h.button
                .key(`${view.keyPrefix}-mcell-${index}`)
                .class(
                  "absolute rounded-xl bg-transparent cursor-pointer focus-visible:outline-4 focus-visible:outline-sky active:bg-white/30"
                )
                .style({
                  left: pct(MapPad.side + col * Cell, size.width),
                  top: pct(MapPad.top + row * Cell, size.height),
                  width: pct(Cell, size.width),
                  height: pct(Cell, size.height)
                })
                .attrs({ type: "button", "aria-label": view.cellLabel(index), "data-map-cell": String(index) })
                .on("click", onCell(index))
            })
        )
    )
}

export interface KeyView {
  readonly kinds: ReadonlyArray<ThingKind>
  readonly names: (kind: ThingKind) => string
  readonly label: string
  readonly row: boolean
}

export const MapKey = <M>(h: Html.H<M>, view: KeyView) =>
  h.ul
    .class("m-0 p-0 list-none flex flex-wrap justify-center gap-1.5", view.row ? "flex-row" : "flex-col flex-nowrap")
    .attrs({ "aria-label": view.label })
    .children(
      view.kinds.map((kind) =>
        h.li
          .key(`key-${kind}`)
          .class("flex items-center gap-1 px-1.5 py-0.5 border-2 border-ink rounded-full bg-cream")
          .attrs({ "aria-label": view.names(kind) })
          .children(
            h.svg
              .class("size-7 compact:size-6")
              .attrs({ viewBox: "-50 -50 100 100", "aria-hidden": "true" })
              .children(ThingSymbol(h, kind, "s", 0, 0, 1.15)),
            h.span.class("text-[0.9rem] leading-none text-muted").attr("aria-hidden", "true").children("="),
            h.svg
              .class("size-7 compact:size-6")
              .attrs({ viewBox: "-50 -50 100 100", "aria-hidden": "true" })
              .children(ThingPicture(h, kind, "p", 0, 0, 1.05))
          )
      )
    )
