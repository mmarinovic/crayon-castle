import type { Html } from "@effect/ui/html"
import { Unpainted } from "../../../constants/basic-colors.ts"
import { Ink } from "../../../constants/brand.ts"
import type { HexColor } from "../../../domain/coloring.ts"

export interface LetterArtOptions {
  readonly letter: string
  readonly ink: HexColor | null
  readonly size: "stage" | "small"
}

export const LetterArt = <M>(h: Html.H<M>, options: LetterArtOptions) =>
  h.svg
    .class("size-full overflow-visible font-display")
    .attrs({ viewBox: "0 0 200 200", "aria-hidden": "true" })
    .children(
      h.svgText
        .attrs({
          x: "100",
          y: "108",
          "text-anchor": "middle",
          "dominant-baseline": "central",
          "font-size": Array.from(options.letter).length > 1 ? "128" : "170",
          fill: options.ink ?? Unpainted,
          stroke: Ink,
          "stroke-width": options.size === "stage" ? "7" : "9",
          "stroke-linejoin": "round",
          "paint-order": "stroke"
        })
        .class("transition-[fill] duration-500 motion-reduce:transition-none")
        .children(options.letter)
    )
