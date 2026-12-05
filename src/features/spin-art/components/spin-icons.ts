import type { Html } from "@effect/ui/html"
import { SpinIcon } from "../../../constants/spin-art.ts"
import { cardOutline } from "../../../engine/spin-art.ts"
import type { CardShape, SpinSpeed } from "../../../engine/spin-art.ts"
import type { SpinDrop } from "../../../services/paint-toys.ts"

const line = { stroke: "currentColor", "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }

const frame = <M>(h: Html.H<M>) =>
  h.svg.class("size-9").attrs({ viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" })

export const SpeedIcon = <M>(h: Html.H<M>, speed: SpinSpeed) =>
  frame(h).children(
    speed === "stop"
      ? [h.rect.attrs({ x: "10", y: "10", width: "16", height: "16", rx: "3", fill: SpinIcon.stop, ...line })]
      : [
          h.path.attrs({ d: "M29 18a11 11 0 1 1-4-8.5", ...line }),
          h.path.attrs({ d: "M26 4v6h-6", ...line }),
          h.circle.attrs({ cx: "18", cy: "18", r: "3", fill: SpinIcon.pin, ...line }),
          ...(speed === "fast"
            ? [h.path.attrs({ d: "M3 14h4 M2 19h5 M3 24h4", ...line, stroke: SpinIcon.whoosh })]
            : [])
        ]
  )

export const ShapeIcon = <M>(h: Html.H<M>, shape: CardShape) =>
  frame(h).children(
    h.path.attrs({
      d: `${cardOutline(shape, 14, 48)
        .map((point, index) => `${index === 0 ? "M" : "L"}${(point.x + 18).toFixed(1)} ${(point.y + 18).toFixed(1)}`)
        .join(" ")}z`,
      fill: SpinIcon.card,
      ...line
    })
  )

export const DropIcon = <M>(h: Html.H<M>, drop: SpinDrop, ink: string) =>
  frame(h).children(
    drop === "drip"
      ? [h.path.attrs({ d: "M18 6c4 6 7 9.5 7 13.5a7 7 0 0 1-14 0C11 15.5 14 12 18 6z", fill: ink, ...line })]
      : [
          h.path.attrs({
            d: "M18 8l3 5 6-3-2 6 6 2-6 3 3 6-6-2-1 6-3-5-4 4v-6l-6 1 4-5-5-4 6-1-1-6z",
            fill: ink,
            ...line
          })
        ]
  )
