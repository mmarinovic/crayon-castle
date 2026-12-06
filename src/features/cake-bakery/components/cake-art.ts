import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { CakeTrims, FlavorInks } from "../../../constants/cake-bakery.ts"
import type { Flavor } from "../../../constants/cake-bakery.ts"

const plateY = 178
const stackRoom = 118
const tallestLayer = 46
const candleRoom = 50

const layerHeightFor = (slots: number): number => Math.min(tallestLayer, stackRoom / Math.max(1, slots))
const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" } as const

export interface CakeArtOptions {
  readonly layers: ReadonlyArray<Flavor>
  readonly slots: number
  readonly candles: number
  readonly digit: number | null
  readonly lit: boolean
}

const widthAt = (index: number): number => 150 - index * 10

const icingPath = (top: number, width: number): string => {
  const left = 100 - width / 2
  const count = Math.max(3, Math.round(width / 18))
  const step = width / count
  const bumps = Array.from(
    { length: count },
    () => `a${(step / 2).toFixed(2)} ${(step / 2.4).toFixed(2)} 0 0 1 ${(-step).toFixed(2)} 0`
  )
  return `M${left} ${top + 4}q0-4 4-4h${width - 8}q4 0 4 4v6${bumps.join("")}z`
}

const Candle = <M>(h: Html.H<M>, x: number, y: number, index: number, lit: boolean) =>
  h.g.key(`candle-${index}`).children(
    h.rect.attrs({
      x: String(x - 4),
      y: String(y - 26),
      width: "8",
      height: "26",
      rx: "2",
      fill: CakeTrims.candles[index % CakeTrims.candles.length] ?? CakeTrims.candles[0],
      ...outline,
      "stroke-width": "2.5"
    }),
    h.path.attrs({ d: `M${x} ${y - 26}v-5`, stroke: CakeTrims.wick, "stroke-width": "2" }),
    lit &&
      h.path.class("motion-safe:animate-pulse").attrs({
        d: `M${x} ${y - 44}c4 5 5 8 0 12-5-4-4-7 0-12z`,
        fill: CakeTrims.flame,
        stroke: Ink,
        "stroke-width": "1.8"
      })
  )

export const CakeArt = <M>(h: Html.H<M>, options: CakeArtOptions) => {
  const layerHeight = layerHeightFor(options.slots)
  const lift = Math.max(0, (plateY - options.slots * layerHeight - candleRoom - 4) / 2)
  const top = plateY - options.layers.length * layerHeight
  const topWidth = widthAt(Math.max(0, options.layers.length - 1))
  const span = topWidth - 24
  const candleX = (index: number): number =>
    options.candles <= 1 ? 100 : 100 - span / 2 + (span * index) / (options.candles - 1)
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: `0 ${lift.toFixed(1)} 200 200`, "aria-hidden": "true" })
    .children(
      h.ellipse.attrs({ cx: "100", cy: String(plateY + 6), rx: "92", ry: "12", fill: CakeTrims.plate, ...outline }),
      h.ellipse.attrs({ cx: "100", cy: String(plateY + 3), rx: "74", ry: "6", fill: CakeTrims.plateRim }),
      Array.from({ length: options.slots - options.layers.length }, (_, offset) => {
        const index = options.layers.length + offset
        const width = widthAt(index)
        return h.rect.key(`slot-${index}`).attrs({
          x: String(100 - width / 2),
          y: String(plateY - (index + 1) * layerHeight),
          width: String(width),
          height: String(layerHeight - 2),
          rx: "8",
          fill: "none",
          stroke: Ink,
          "stroke-width": "2.5",
          "stroke-dasharray": "6 6",
          opacity: "0.45"
        })
      }),
      options.layers.map((flavor, index) => {
        const width = widthAt(index)
        const y = plateY - (index + 1) * layerHeight
        return h.g
          .key(`layer-${index}`)
          .class("motion-safe:animate-swirl")
          .children(
            h.rect.attrs({
              x: String(100 - width / 2),
              y: String(y),
              width: String(width),
              height: String(layerHeight),
              rx: "8",
              fill: FlavorInks[flavor],
              ...outline
            }),
            h.path.attrs({
              d: `M${100 - width / 2 + 6} ${y + layerHeight / 2}h${width - 12}`,
              stroke: CakeTrims.icing,
              "stroke-width": "4",
              "stroke-linecap": "round",
              "stroke-dasharray": "2 9"
            })
          )
      }),
      options.layers.length > 0 &&
        h.path.key("icing").attrs({
          d: icingPath(top, topWidth),
          fill: CakeTrims.icing,
          stroke: Ink,
          "stroke-width": "2.5",
          "stroke-linejoin": "round"
        }),
      options.layers.length > 0 &&
        Array.from({ length: options.candles }, (_, index) => Candle(h, candleX(index), top + 2, index, options.lit)),
      options.digit !== null &&
        h.g.key("digit").children(
          h.circle.attrs({ cx: "100", cy: String(Math.max(30, top - 30)), r: "24", fill: CakeTrims.paper, ...outline }),
          h.svgText
            .class("font-display")
            .attrs({
              x: "100",
              y: String(Math.max(30, top - 30)),
              "text-anchor": "middle",
              "dominant-baseline": "central",
              "font-size": "30",
              "font-weight": "800",
              fill: Ink
            })
            .children(String(options.digit))
        )
    )
}
