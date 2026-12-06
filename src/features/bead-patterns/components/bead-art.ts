import type { Html } from "@effect/ui/html"
import { BeadGap, BeadPaints, BeadString } from "../../../constants/bead-patterns.ts"
import type { BeadColor } from "../../../constants/bead-patterns.ts"
import { BrandSun, Ink } from "../../../constants/brand.ts"

export const BeadArt = <M>(h: Html.H<M>, color: BeadColor, radius: number) => {
  const paint = BeadPaints[color]
  return h.g.children(
    h.circle.attrs({ r: String(radius), fill: paint.fill, stroke: Ink, "stroke-width": String(radius * 0.14) }),
    h.circle.attrs({
      r: String(radius * 0.62),
      fill: "none",
      stroke: paint.shade,
      "stroke-width": String(radius * 0.12),
      opacity: "0.45"
    }),
    h.circle.attrs({
      cx: String(-radius * 0.34),
      cy: String(-radius * 0.38),
      r: String(radius * 0.2),
      fill: paint.shine
    }),
    h.circle.attrs({ r: String(radius * 0.16), fill: Ink, opacity: "0.55" })
  )
}

export interface BeadSlot {
  readonly color: BeadColor | null
  readonly next: boolean
}

const spacing = 92
const radius = 36
const sag = 26

const yAt = (index: number, count: number): number => {
  const t = count <= 1 ? 0.5 : index / (count - 1)
  return sag * Math.sin(Math.PI * t)
}

export const BeadRow = <M>(
  h: Html.H<M>,
  options: {
    readonly slots: ReadonlyArray<BeadSlot>
    readonly label: string
    readonly cheer: boolean
    readonly columns?: number
  }
) => {
  const count = options.slots.length
  const width = (options.columns ?? count) * spacing + 40
  const points = options.slots.map((_, index) => `${40 + index * spacing},${60 + yAt(index, count)}`)
  return h.svg
    .class("w-full max-h-full overflow-visible")
    .attrs({ viewBox: `0 0 ${width + 40} 150`, role: "img", "aria-label": options.label })
    .children(
      h.polyline.attrs({
        points: [`0,40`, ...points, `${width + 40},40`].join(" "),
        fill: "none",
        stroke: BeadString,
        "stroke-width": "6",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      }),
      options.slots.map((slot, index) =>
        h.g
          .key(String(index))
          .attrs({ transform: `translate(${40 + index * spacing} ${60 + yAt(index, count)})` })
          .children(
            h.g
              .class(
                slot.color !== null && options.cheer
                  ? "motion-safe:animate-bounce"
                  : slot.next
                    ? "motion-safe:animate-pulse"
                    : ""
              )
              .children(
                slot.color === null
                  ? h.circle.attrs({
                      r: String(radius),
                      fill: BeadGap,
                      stroke: slot.next ? BrandSun : Ink,
                      "stroke-width": String(slot.next ? 8 : 4),
                      "stroke-dasharray": "10 8"
                    })
                  : BeadArt(h, slot.color, radius)
              )
          )
      )
    )
}
