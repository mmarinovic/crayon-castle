import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BowInks, KiteInks, KiteTrims } from "../../../constants/kite-maker.ts"
import type { BowColor, KiteColor, KitePattern, KiteShape } from "../../../constants/kite-maker.ts"
import type { Point } from "../../../engine/geometry.ts"
import { kiteHub, kiteOutline, kitePanels, kiteTail, tailWave } from "../../../engine/kite-maker.ts"
import type { PanelPaint } from "../../../engine/kite-maker.ts"

const points = (polygon: ReadonlyArray<Point>): string => polygon.map((point) => `${point.x},${point.y}`).join(" ")

const patternId = (prefix: string, pattern: KitePattern): string => `${prefix}-${pattern}`

export const PatternDefs = <M>(h: Html.H<M>, prefix: string) =>
  h.defs.children(
    h.pattern
      .attrs({ id: patternId(prefix, "dots"), width: "18", height: "18", patternUnits: "userSpaceOnUse" })
      .children(
        h.circle.attrs({ cx: "5", cy: "5", r: "3.4", fill: KiteTrims.patternInk }),
        h.circle.attrs({ cx: "14", cy: "14", r: "3.4", fill: KiteTrims.patternInk })
      ),
    h.pattern
      .attrs({
        id: patternId(prefix, "stripes"),
        width: "16",
        height: "16",
        patternUnits: "userSpaceOnUse",
        patternTransform: "rotate(35)"
      })
      .children(h.rect.attrs({ x: "0", y: "0", width: "6", height: "16", fill: KiteTrims.patternInk })),
    h.pattern
      .attrs({ id: patternId(prefix, "zigzag"), width: "20", height: "14", patternUnits: "userSpaceOnUse" })
      .children(
        h.path.attrs({
          d: "M0 9l5-5 5 5 5-5 5 5",
          fill: "none",
          stroke: KiteTrims.patternInk,
          "stroke-width": "3",
          "stroke-linejoin": "round"
        })
      )
  )

export const Swatch = <M>(h: Html.H<M>, color: KiteColor, pattern: KitePattern, prefix: string) =>
  h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 40 40", "aria-hidden": "true" })
    .children(
      PatternDefs(h, prefix),
      h.circle.attrs({ cx: "20", cy: "20", r: "17", fill: KiteInks[color], stroke: Ink, "stroke-width": "3" }),
      pattern !== "plain" &&
        h.circle.attrs({ cx: "20", cy: "20", r: "15.5", fill: `url(#${patternId(prefix, pattern)})` })
    )

const Bow = <M>(h: Html.H<M>, bow: BowColor, at: Point, index: number) =>
  h.g
    .key(`bow-${index}`)
    .attrs({ transform: `translate(${at.x} ${at.y})` })
    .children(
      h.g.class("motion-safe:animate-swirl [transform-box:fill-box] origin-center").children(
        h.path.attrs({
          d: "M0 0l-13-8v16z M0 0l13-8v16z",
          fill: BowInks[bow],
          stroke: Ink,
          "stroke-width": "2.5",
          "stroke-linejoin": "round"
        }),
        h.circle.attrs({ cx: "0", cy: "0", r: "3.5", fill: BowInks[bow], stroke: Ink, "stroke-width": "2.5" })
      )
    )

export interface KiteArtOptions<M> {
  readonly shape: KiteShape
  readonly panels: ReadonlyArray<PanelPaint | null>
  readonly bows: ReadonlyArray<BowColor>
  readonly tail: boolean
  readonly gust: number
  readonly prefix: string
  readonly tap: ((index: number) => M) | null
  readonly panelLabel: (index: number) => string
  readonly painted: number | null
}

export const kiteHeight = (tail: boolean, bows: number): number => (tail ? 220 + Math.max(2, bows + 1) * 26 : 200)

export const KiteArt = <M>(h: Html.H<M>, options: KiteArtOptions<M>) => {
  const outline = kiteOutline(options.shape)
  const hub = kiteHub(options.shape)
  const tailTop = kiteTail(options.shape)
  const wave = tailWave(options.bows.length, options.gust).map((point) => ({
    x: tailTop.x + point.x,
    y: tailTop.y + point.y
  }))
  const tailPath = wave.reduce(
    (path, point, index) => (index === 0 ? `M${point.x} ${point.y}` : `${path} L${point.x} ${point.y}`),
    ""
  )
  return h.svg
    .class("size-full overflow-visible")
    .attrs({
      viewBox: `0 0 200 ${kiteHeight(options.tail, options.bows.length)}`,
      "aria-hidden": options.tap === null ? "true" : undefined
    })
    .children(
      PatternDefs(h, options.prefix),
      options.tail &&
        h.path.key("tail").attrs({
          d: tailPath,
          fill: "none",
          stroke: KiteTrims.string,
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        }),
      kitePanels(options.shape).map((polygon, index) => {
        const paint = options.panels[index] ?? null
        const body = h.polygon.attrs({
          points: points(polygon),
          fill: paint === null ? KiteTrims.blank : KiteInks[paint.color],
          stroke: Ink,
          "stroke-width": "3",
          "stroke-linejoin": "round"
        })
        const overlay =
          paint !== null &&
          paint.pattern !== "plain" &&
          h.polygon.attrs({
            points: points(polygon),
            fill: `url(#${patternId(options.prefix, paint.pattern)})`,
            "pointer-events": "none"
          })
        const group = h.g.key(`panel-${index}-${options.painted === index ? JSON.stringify(paint) : "still"}`)
        return (
          options.tap === null
            ? group
            : group
                .class(
                  "cursor-pointer",
                  options.painted === index && "motion-safe:animate-swirl [transform-box:fill-box] origin-center"
                )
                .attrs({ role: "button", "aria-label": options.panelLabel(index) })
                .on("click", options.tap(index))
        ).children(body, overlay)
      }),
      h.polygon.attrs({
        points: points(outline),
        fill: "none",
        stroke: Ink,
        "stroke-width": "4.5",
        "stroke-linejoin": "round",
        "pointer-events": "none"
      }),
      h.path.attrs({
        d: outline.map((point) => `M${hub.x} ${hub.y}L${point.x} ${point.y}`).join(" "),
        stroke: KiteTrims.spar,
        "stroke-width": "2",
        "stroke-dasharray": "1 0",
        opacity: "0.55",
        "pointer-events": "none"
      }),
      options.tail && options.bows.map((bow, index) => Bow(h, bow, wave[index + 1] ?? tailTop, index))
    )
}
