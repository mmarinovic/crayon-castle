import type { Html } from "@effect/ui/html"
import { IconPaths } from "../../../components/icon.ts"
import { LanternPaints, LanternScene } from "../../../constants/lantern-ripple.ts"
import type { LanternLevel } from "../../../engine/lantern-ripple.ts"
import { turnedSpot } from "../../../engine/lantern-ripple.ts"

export type Layout = "wide" | "tall"

export interface SkyGeometry {
  readonly width: number
  readonly height: number
  readonly cx: number
  readonly cy: number
  readonly cell: number
  readonly water: number
}

export const skyGeometry = (layout: Layout): SkyGeometry =>
  layout === "wide"
    ? { width: 1000, height: 700, cx: 500, cy: 300, cell: 150, water: 560 }
    : { width: 800, height: 1300, cx: 400, cy: 560, cell: 220, water: 980 }

export interface Point {
  readonly x: number
  readonly y: number
}

const spotOffset = (level: LanternLevel, g: SkyGeometry, spot: number): Point => ({
  x: ((spot % level.cols) - (level.cols - 1) / 2) * g.cell,
  y: (Math.floor(spot / level.cols) - (level.rows - 1) / 2) * g.cell
})

export const spotOnScreen = (level: LanternLevel, g: SkyGeometry, spot: number, quarter: number): Point => {
  const visible = quarter === 0 || level.rows !== level.cols ? spot : turnedSpot(spot, level.cols, quarter)
  const offset = spotOffset(level, g, visible)
  return { x: g.cx + offset.x, y: g.cy + offset.y }
}

export interface LanternView {
  readonly spot: number
  readonly color: number | null
  readonly bright: boolean
  readonly hint: number | null
  readonly wobble: string | null
}

export interface LanternSceneOptions {
  readonly layout: Layout
  readonly level: LanternLevel
  readonly lanterns: ReadonlyArray<LanternView>
  readonly quarter: number
  readonly turnMs: number
  readonly rewind: string | null
  readonly sparks: string | null
  readonly ripples: ReadonlyArray<{ readonly key: string; readonly spot: number; readonly color: number }>
  readonly label: string
}

const StarField = [
  [0.06, 0.08, 2.6],
  [0.14, 0.22, 1.8],
  [0.22, 0.05, 2],
  [0.3, 0.16, 1.6],
  [0.4, 0.04, 2.4],
  [0.52, 0.12, 1.7],
  [0.62, 0.06, 2.2],
  [0.7, 0.2, 1.6],
  [0.86, 0.1, 2.6],
  [0.94, 0.26, 1.8],
  [0.04, 0.38, 1.6],
  [0.95, 0.46, 2],
  [0.1, 0.55, 1.5],
  [0.9, 0.6, 1.7]
] as const

const Sky = <M>(h: Html.H<M>, layout: Layout, g: SkyGeometry) =>
  h.g.children(
    h.rect.attrs({ width: String(g.width), height: String(g.height), fill: `url(#lr-${layout}-sky)` }),
    StarField.map(([x, y, r], index) =>
      h.circle
        .key(`star-${index}`)
        .class(index % 3 === 0 ? "motion-safe:animate-pulse" : "")
        .style(index % 3 === 0 ? { animationDelay: `${index * 230}ms` } : {})
        .attrs({
          cx: (x * g.width).toFixed(0),
          cy: (y * g.water).toFixed(0),
          r: String(r * (layout === "wide" ? 1.6 : 2.2)),
          fill: LanternScene.star
        })
    ),
    h.g
      .attr("transform", `translate(${g.width * (layout === "wide" ? 0.88 : 0.82)} ${layout === "wide" ? 90 : 120})`)
      .children(
        h.circle.attrs({ r: layout === "wide" ? "64" : "80", fill: `url(#lr-${layout}-moonglow)` }),
        h.circle.attrs({ r: layout === "wide" ? "34" : "44", fill: LanternScene.moon }),
        h.circle.attrs({
          cx: layout === "wide" ? "14" : "18",
          cy: layout === "wide" ? "-8" : "-10",
          r: layout === "wide" ? "30" : "38",
          fill: LanternScene.skyTop,
          opacity: "0.9"
        })
      )
  )

const Water = <M>(h: Html.H<M>, layout: Layout, g: SkyGeometry) =>
  h.g.children(
    h.rect.attrs({
      y: String(g.water),
      width: String(g.width),
      height: String(g.height - g.water),
      fill: `url(#lr-${layout}-water)`
    }),
    h.path.attrs({
      d: `M0 ${g.water} H${g.width}`,
      stroke: LanternScene.waterLine,
      "stroke-width": "4"
    }),
    [0.25, 0.5, 0.75].map((share, index) => {
      const y = g.water + (g.height - g.water) * share
      return h.path.key(`wave-${index}`).attrs({
        d: `M${g.width * 0.08 + index * 40} ${y} q30 -10 60 0 t60 0 M${g.width * 0.62 - index * 50} ${y + 14} q30 -10 60 0 t60 0`,
        fill: "none",
        stroke: LanternScene.waterLine,
        "stroke-width": "3",
        "stroke-linecap": "round",
        opacity: "0.7"
      })
    })
  )

const Defs = <M>(h: Html.H<M>, layout: Layout) =>
  h.defs.children(
    h.linearGradient
      .attrs({ id: `lr-${layout}-sky`, x1: "0", y1: "0", x2: "0", y2: "1" })
      .children(
        h.stop.attrs({ offset: "0", "stop-color": LanternScene.skyTop }),
        h.stop.attrs({ offset: "0.6", "stop-color": LanternScene.skyMid }),
        h.stop.attrs({ offset: "0.82", "stop-color": LanternScene.skyBottom })
      ),
    h.linearGradient
      .attrs({ id: `lr-${layout}-water`, x1: "0", y1: "0", x2: "0", y2: "1" })
      .children(
        h.stop.attrs({ offset: "0", "stop-color": LanternScene.skyMid }),
        h.stop.attrs({ offset: "1", "stop-color": LanternScene.water })
      ),
    h.radialGradient
      .attrs({ id: `lr-${layout}-moonglow` })
      .children(
        h.stop.attrs({ offset: "0.4", "stop-color": LanternScene.moon, "stop-opacity": "0.5" }),
        h.stop.attrs({ offset: "1", "stop-color": LanternScene.moon, "stop-opacity": "0" })
      ),
    [...LanternPaints, LanternScene.paper].map((color, index) =>
      h.radialGradient
        .key(`glow-${index}`)
        .attrs({ id: `lr-${layout}-glow-${index}` })
        .children(
          h.stop.attrs({ offset: "0.25", "stop-color": color, "stop-opacity": "0.85" }),
          h.stop.attrs({ offset: "1", "stop-color": color, "stop-opacity": "0" })
        )
    )
  )

const Lantern = <M>(h: Html.H<M>, layout: Layout, g: SkyGeometry, view: LanternView, counter: number) => {
  const r = g.cell * 0.27
  const lit = view.color !== null
  const paint = view.color === null ? LanternScene.paper : (LanternPaints[view.color] ?? LanternScene.paper)
  const glowId = view.color === null ? LanternPaints.length : view.color
  const hint = view.hint === null ? null : (LanternPaints[view.hint] ?? null)
  return h.g
    .class("transition-[rotate] ease-in-out motion-reduce:transition-none")
    .style({ rotate: `${counter * -90}deg`, transitionDuration: "inherit" })
    .children(
      h.circle
        .class("transition-opacity duration-300 motion-reduce:transition-none")
        .attrs({ r: String(r * 2.6), fill: `url(#lr-${layout}-glow-${glowId})` })
        .style({ opacity: lit && view.bright ? "1" : lit ? "0.55" : "0.18" }),
      hint !== null &&
        h.circle
          .key("hint")
          .class("motion-safe:animate-pulse")
          .attrs({
            r: String(r * 1.7),
            fill: "none",
            stroke: hint,
            "stroke-width": "8",
            "stroke-dasharray": "14 12"
          }),
      h.g
        .key(view.wobble ?? "still")
        .class(view.wobble === null ? "" : "motion-safe:animate-swirl")
        .children(
          h.path.attrs({
            d: `M0 ${-r * 1.75} V${-r * 1.2}`,
            stroke: LanternScene.ring,
            "stroke-width": "3",
            opacity: "0.7"
          }),
          h.rect.attrs({
            x: String(-r * 0.42),
            y: String(-r * 1.3),
            width: String(r * 0.84),
            height: String(r * 0.26),
            rx: "5",
            fill: LanternScene.cap,
            stroke: LanternScene.ink,
            "stroke-width": "3"
          }),
          h.ellipse
            .class("transition-[fill] duration-300 motion-reduce:transition-none")
            .style({ fill: paint })
            .attrs({ rx: String(r), ry: String(r * 1.12), stroke: LanternScene.ink, "stroke-width": "4" }),
          [0.35, 0.72].map((share) =>
            h.ellipse.key(`rib-${share}`).attrs({
              rx: String(r * share),
              ry: String(r * 1.12),
              fill: "none",
              stroke: LanternScene.rib,
              "stroke-width": "2.5",
              opacity: "0.28"
            })
          ),
          [-0.55, 0, 0.55].map((share) =>
            h.path.key(`band-${share}`).attrs({
              d: `M${-r * Math.sqrt(1 - share * share)} ${share * r * 1.12} H${r * Math.sqrt(1 - share * share)}`,
              stroke: LanternScene.rib,
              "stroke-width": "2",
              opacity: "0.2"
            })
          ),
          h.ellipse.attrs({
            cx: String(-r * 0.38),
            cy: String(-r * 0.45),
            rx: String(r * 0.2),
            ry: String(r * 0.34),
            fill: LanternScene.hint,
            opacity: lit ? "0.55" : "0.8"
          }),
          h.rect.attrs({
            x: String(-r * 0.36),
            y: String(r * 1.04),
            width: String(r * 0.72),
            height: String(r * 0.22),
            rx: "5",
            fill: LanternScene.cap,
            stroke: LanternScene.ink,
            "stroke-width": "3"
          }),
          h.path.attrs({
            d: `M0 ${r * 1.26} V${r * 1.7}`,
            stroke: lit ? paint : LanternScene.ring,
            "stroke-width": "5",
            "stroke-linecap": "round"
          })
        )
    )
}

const Reflection = <M>(h: Html.H<M>, g: SkyGeometry, x: number, color: number, key: string) =>
  h.ellipse
    .key(key)
    .class("motion-safe:animate-pulse")
    .attrs({
      cx: x.toFixed(1),
      cy: String(g.water + (g.height - g.water) * 0.32),
      rx: String(g.cell * 0.13),
      ry: String((g.height - g.water) * 0.3),
      fill: LanternPaints[color] ?? LanternScene.paper,
      opacity: "0.3"
    })

const Rewind = <M>(h: Html.H<M>, g: SkyGeometry, key: string) =>
  h.g.key(key).children(
    h.g
      .class(
        "transition-[translate,opacity] duration-[1600ms] ease-in-out translate-x-(--sweep) opacity-30 starting:translate-x-0 starting:opacity-100 motion-reduce:transition-none"
      )
      .style({ "--sweep": `${(-g.width * 1.25).toFixed(0)}px` })
      .children(
        [0, 1, 2].map((index) =>
          h.path.key(`arc-${index}`).attrs({
            d: `M${g.width + 80 + index * 52} ${g.cy - g.cell * 1.8} q-${g.cell * 1.1} ${g.cell * 1.8} 0 ${g.cell * 3.6}`,
            fill: "none",
            stroke: LanternScene.ring,
            "stroke-width": String(10 - index * 3),
            "stroke-linecap": "round",
            opacity: String(0.9 - index * 0.25)
          })
        ),
        h.path.attrs({
          d: IconPaths.rewind,
          transform: `translate(${g.width - 30} ${g.cy - 40}) scale(3.4)`,
          fill: LanternScene.ring,
          stroke: LanternScene.ink,
          "stroke-width": "1.2",
          "stroke-linejoin": "round"
        })
      )
  )

const Sparks = <M>(
  h: Html.H<M>,
  g: SkyGeometry,
  points: ReadonlyArray<Point & { readonly color: number }>,
  key: string
) =>
  h.g.key(key).children(
    points.flatMap((point, index) =>
      [0, 1, 2, 3].map((part) => {
        const drift = (part - 1.5) * g.cell * 0.22
        return h.circle
          .key(`spark-${index}-${part}`)
          .class(
            "transition-[translate,opacity] duration-[1800ms] ease-out translate-x-(--drift) translate-y-(--rise) opacity-0 starting:translate-x-0 starting:translate-y-0 starting:opacity-100 motion-reduce:hidden"
          )
          .style({
            "--drift": `${drift.toFixed(0)}px`,
            "--rise": `${(-g.cell * (1.4 + part * 0.35)).toFixed(0)}px`,
            transitionDelay: `${(index * 90 + part * 120).toFixed(0)}ms`
          })
          .attrs({
            cx: point.x.toFixed(1),
            cy: point.y.toFixed(1),
            r: String(5 + (part % 2) * 3),
            fill: part % 2 === 0 ? LanternScene.spark : (LanternPaints[point.color] ?? LanternScene.spark)
          })
      })
    )
  )

export const LanternSceneView = <M>(h: Html.H<M>, options: LanternSceneOptions) => {
  const layout = options.layout
  const g = skyGeometry(layout)
  const level = options.level
  const placed = options.lanterns.map((view) => ({ view, at: spotOffset(level, g, view.spot) }))
  const screen = (spot: number) => spotOnScreen(level, g, spot, options.quarter)
  return h.svg
    .class("block size-full")
    .attrs({
      viewBox: `0 0 ${g.width} ${g.height}`,
      role: "img",
      "aria-label": options.label,
      preserveAspectRatio: "xMidYMid meet"
    })
    .children(
      Defs(h, layout),
      Sky(h, layout, g),
      Water(h, layout, g),
      options.lanterns.flatMap((view) =>
        view.color === null ? [] : [Reflection(h, g, screen(view.spot).x, view.color, `reflect-${view.spot}`)]
      ),
      options.ripples.map((ripple) => {
        const at = screen(ripple.spot)
        return h.ellipse
          .key(ripple.key)
          .class(
            "[transform-box:fill-box] origin-center motion-safe:animate-[ping_1.4s_ease-out_1_forwards] motion-reduce:hidden"
          )
          .attrs({
            cx: at.x.toFixed(1),
            cy: String(g.water + (g.height - g.water) * 0.3),
            rx: String(g.cell * 0.5),
            ry: String(g.cell * 0.12),
            fill: "none",
            stroke: LanternPaints[ripple.color] ?? LanternScene.ring,
            "stroke-width": "5"
          })
      }),
      h.g.attr("transform", `translate(${g.cx} ${g.cy})`).children(
        h.g
          .class("transition-[rotate] ease-in-out motion-reduce:transition-none")
          .style({ rotate: `${options.quarter * 90}deg`, transitionDuration: `${options.turnMs}ms` })
          .children(
            level.rows === level.cols &&
              h.circle.key("ring").attrs({
                r: String(g.cell * 1.62),
                fill: "none",
                stroke: LanternScene.ring,
                "stroke-width": "3",
                "stroke-dasharray": "2 14",
                "stroke-linecap": "round",
                opacity: "0.5"
              }),
            level.rows === level.cols &&
              h.circle.key("ring-mark").attrs({
                cy: String(-g.cell * 1.62),
                r: "9",
                fill: LanternScene.ring,
                opacity: "0.8"
              }),
            placed.map(({ view, at }) =>
              h.g
                .key(`lantern-${view.spot}`)
                .attr("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`)
                .style({ transitionDuration: `${options.turnMs}ms` })
                .children(Lantern(h, layout, g, view, options.quarter))
            )
          )
      ),
      options.rewind !== null && Rewind(h, g, options.rewind),
      options.sparks !== null &&
        Sparks(
          h,
          g,
          options.lanterns.flatMap((view) =>
            view.color === null ? [] : [{ ...screen(view.spot), color: view.color }]
          ),
          options.sparks
        )
    )
}
