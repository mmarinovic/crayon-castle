import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import type { Mandala } from "../../../engine/mandala.ts"
import { animate } from "../../../components/game-kit/motion.ts"

export interface MandalaArtOptions<M> {
  readonly mandala: Mandala
  readonly ink: (area: number) => string
  readonly painted: { readonly area: number; readonly count: number } | null
  readonly tap: ((area: number) => M) | null
  readonly label: (area: number) => string
}

const outline = { stroke: Ink, "stroke-width": "1.6", "stroke-linejoin": "round", "fill-rule": "evenodd" } as const

export const MandalaArt = <M>(h: Html.H<M>, options: MandalaArtOptions<M>) =>
  h.svg
    .class("block size-full overflow-visible")
    .attrs({ viewBox: "-100 -100 200 200", "aria-hidden": options.tap === null ? "true" : undefined })
    .children(
      options.mandala.areas.map((area, index) => {
        const plain = h.g
          .key(`area-${index}-${options.painted?.area === index ? options.painted.count : 0}`)
          .class(options.tap !== null && "cursor-pointer")
        const group = options.painted?.area === index ? plain.onMount(animate("glow")) : plain
        const live =
          options.tap === null
            ? group
            : group.attrs({ role: "button", "aria-label": options.label(index) }).on("click", options.tap(index))
        return live.children(
          area.copies.map((d, copy) =>
            h.path
              .key(`copy-${copy}`)
              .class("transition-[fill] duration-300 motion-reduce:transition-none")
              .attrs({ d, fill: options.ink(index), ...outline })
          )
        )
      })
    )
