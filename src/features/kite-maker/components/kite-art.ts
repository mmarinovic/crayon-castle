import type { Html } from "@effect/ui/html"
import { SvgParts } from "../../../components/svg-parts.ts"
import type { BowColor, KiteColor, KitePattern, KiteShape } from "../../../constants/kite-maker.ts"
import { drawKite, kiteSwatchParts } from "../../../engine/kite-maker.ts"
import type { PanelPaint } from "../../../engine/kite-maker.ts"

export const Swatch = <M>(h: Html.H<M>, color: KiteColor, pattern: KitePattern, prefix: string) =>
  h.svg
    .class("size-full")
    .attrs({ viewBox: "0 0 40 40", "aria-hidden": "true" })
    .children(SvgParts(h, kiteSwatchParts(color, pattern, prefix)))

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

export const KiteArt = <M>(h: Html.H<M>, options: KiteArtOptions<M>) => {
  const drawing = drawKite(options, options.prefix)
  return h.svg
    .class("size-full overflow-visible")
    .attrs({
      viewBox: `0 0 200 ${drawing.height}`,
      "aria-hidden": options.tap === null ? "true" : undefined
    })
    .children(
      SvgParts(h, [drawing.defs], "defs"),
      drawing.tail !== null && SvgParts(h, [drawing.tail], "tail"),
      drawing.panels.map((parts, index) => {
        const paint = options.panels[index] ?? null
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
        ).children(SvgParts(h, parts, `panel-${index}`))
      }),
      SvgParts(h, drawing.frame, "frame"),
      drawing.bows.map((bow, index) =>
        h.g
          .key(`bow-${index}`)
          .attrs({ transform: `translate(${bow.at.x} ${bow.at.y})` })
          .children(
            h.g
              .class("motion-safe:animate-swirl [transform-box:fill-box] origin-center")
              .children(SvgParts(h, bow.parts, `bow-${index}`))
          )
      )
    )
}
