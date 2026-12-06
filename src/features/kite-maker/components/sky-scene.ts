import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { KiteTrims } from "../../../constants/kite-maker.ts"
import type { KiteFlight } from "../../../engine/kite-maker.ts"

const Cloud = <M>(h: Html.H<M>, x: number, y: number, scale: number, key: string) =>
  h.path.key(key).attrs({
    d: `M${x} ${y}a${12 * scale} ${12 * scale} 0 0 1 ${22 * scale} -${8 * scale}a${16 * scale} ${16 * scale} 0 0 1 ${30 * scale} ${4 * scale}a${10 * scale} ${10 * scale} 0 0 1 ${4 * scale} ${18 * scale}h-${56 * scale}a${8 * scale} ${8 * scale} 0 0 1 0 -${14 * scale}z`,
    fill: KiteTrims.cloud,
    stroke: Ink,
    "stroke-width": "2",
    opacity: "0.95"
  })

export interface SkySceneOptions<C> {
  readonly flight: KiteFlight
  readonly gustMs: number
  readonly kite: C
  readonly label: string
}

export const SkyScene = <M, C extends View.Children<M>>(h: Html.H<M>, options: SkySceneOptions<C>) =>
  h.div
    .key("sky")
    .class("relative size-full overflow-hidden border-3 border-ink rounded-5xl shadow-hard-5")
    .style({ background: `linear-gradient(${KiteTrims.sky}, ${KiteTrims.skyLow})` })
    .attrs({ role: "img", "aria-label": options.label })
    .children(
      h.svg
        .class("absolute inset-0 size-full")
        .attrs({ viewBox: "0 0 400 300", preserveAspectRatio: "xMidYMax slice", "aria-hidden": "true" })
        .children(
          h.circle.attrs({ cx: "350", cy: "48", r: "24", fill: KiteTrims.sun, stroke: Ink, "stroke-width": "2.5" }),
          Cloud(h, 40, 60, 1, "cloud-a"),
          Cloud(h, 230, 96, 0.8, "cloud-b"),
          Cloud(h, 120, 140, 0.6, "cloud-c"),
          h.path.attrs({
            d: "M0 262c60-30 120-30 190-8s150 12 210-14V300H0z",
            fill: KiteTrims.hill,
            stroke: Ink,
            "stroke-width": "2.5"
          }),
          h.path.attrs({ d: "M0 285c80-18 160-14 230 0s120 4 170-8V300H0z", fill: KiteTrims.hillDark })
        ),
      h.svg
        .class("absolute inset-0 size-full pointer-events-none")
        .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" })
        .children(
          h.path
            .class("transition-all ease-in-out motion-reduce:transition-none")
            .style({ transitionDuration: `${options.gustMs}ms` })
            .attrs({
              d: `M50 100Q${(options.flight.x + 50) / 2 + 6} ${(options.flight.y + 100) / 2 + 12} ${options.flight.x} ${options.flight.y + 6}`,
              fill: "none",
              stroke: KiteTrims.string,
              "stroke-width": "0.5",
              "vector-effect": "non-scaling-stroke"
            })
        ),
      h.div
        .class(
          "absolute w-[min(26cqw,30cqh)] -translate-x-1/2 -translate-y-[12%] transition-all ease-in-out motion-reduce:transition-none"
        )
        .style({
          left: `${options.flight.x}%`,
          top: `${options.flight.y}%`,
          rotate: `${options.flight.tilt}deg`,
          transitionDuration: `${options.gustMs}ms`
        })
        .children(options.kite)
    )
