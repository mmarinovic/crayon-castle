import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { DayNightInks, NightDrawOrder, NightPartPaths, NightTrims } from "../../../constants/day-and-night.ts"
import type { DayNightCrayon, NightPart, Phase } from "../../../constants/day-and-night.ts"
import { sparklePath } from "../../../engine/day-and-night.ts"

export interface NightSceneOptions<M> {
  readonly phase: Phase
  readonly crayon: (part: NightPart) => DayNightCrayon | null
  readonly open: (part: NightPart) => boolean
  readonly setting: boolean
  readonly tap: ((part: NightPart) => M) | null
  readonly label: (part: NightPart) => string
}

const outline = { stroke: Ink, "stroke-width": "3", "stroke-linejoin": "round" } as const

export const NightScene = <M>(h: Html.H<M>, options: NightSceneOptions<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "0 0 300 200", "aria-hidden": options.tap === null ? "true" : undefined })
    .children(
      NightDrawOrder.map((part) => {
        const crayon = options.crayon(part)
        const open = options.open(part)
        const shape = h.path.class("transition-[fill] duration-300 motion-reduce:transition-none").attrs({
          d: NightPartPaths[options.phase][part],
          fill: crayon === null ? NightTrims.unpainted : DayNightInks[crayon],
          ...outline,
          "stroke-dasharray": open && crayon === null ? "6 5" : "none"
        })
        const group = h.g
          .key(`${options.phase}-${part}`)
          .class(
            part === "light" && "transition-transform duration-[1200ms] ease-in motion-reduce:transition-none",
            part === "light" && options.setting && "translate-y-[120px]",
            options.tap !== null && open && "cursor-pointer"
          )
        const live =
          options.tap === null || !open
            ? group
            : group.attrs({ role: "button", "aria-label": options.label(part) }).on("click", options.tap(part))
        return live.children(
          shape,
          part === "sky" &&
            options.phase === "night" &&
            NightTrims.stars.map((spot, index) =>
              h.path.key(`star-${index}`).attrs({
                d: sparklePath(spot.x, spot.y, spot.r),
                fill: NightTrims.star,
                stroke: Ink,
                "stroke-width": "1",
                "stroke-linejoin": "round",
                "pointer-events": "none"
              })
            ),
          part === "tree" &&
            h.path.attrs({
              d: NightTrims.trunkPath,
              fill: NightTrims.trunk,
              ...outline,
              "pointer-events": "none"
            }),
          part === "door" &&
            h.circle.attrs({
              cx: String(NightTrims.knob.x),
              cy: String(NightTrims.knob.y),
              r: String(NightTrims.knob.r),
              fill: Ink,
              "pointer-events": "none"
            })
        )
      })
    )
