import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { SvgParts } from "../../../components/svg-parts.ts"
import { KiteTrims } from "../../../constants/kite-maker.ts"
import { skyParts } from "../../../engine/kite-maker.ts"
import type { KiteFlight } from "../../../engine/kite-maker.ts"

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
        .children(SvgParts(h, skyParts)),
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
