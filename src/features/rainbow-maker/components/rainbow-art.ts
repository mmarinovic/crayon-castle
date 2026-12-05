import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BasicInks, Unpainted } from "../../../constants/basic-colors.ts"
import { RainbowOrder, RainbowSky } from "../../../constants/rainbow-maker.ts"

const cx = 200
const cy = 214
const outer = 176
const band = 24

const arcPath = (radius: number): string => `M${cx - radius} ${cy}A${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`

const Cloud = <M>(h: Html.H<M>, x: number) =>
  h.path.attrs({
    d: `M${x - 44} ${cy + 6}c-12 0-16-18-2-22 0-14 18-20 26-10 6-14 30-12 32 4 14-2 20 16 8 22-4 4-8 6-14 6z`,
    fill: RainbowSky.cloud,
    stroke: Ink,
    "stroke-width": "4",
    "stroke-linejoin": "round"
  })

export interface RainbowArtOptions {
  readonly painted: (arch: number) => boolean
  readonly next: number | null
  readonly hint: boolean
  readonly done: boolean
}

export const RainbowArt = <M>(h: Html.H<M>, options: RainbowArtOptions) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 400 236", "aria-hidden": "true" })
    .children(
      options.done &&
        h.g
          .key("sun")
          .class("[transform-box:fill-box] origin-center motion-safe:animate-swirl")
          .children(
            h.circle.attrs({ cx: "352", cy: "42", r: "24", fill: RainbowSky.sun, stroke: Ink, "stroke-width": "4" }),
            h.path.attrs({
              d: "M352 6v-6 M352 84v6 M316 42h-6 M388 42h6 M326 16l-4-4 M378 68l4 4 M378 16l4-4 M326 68l-4 4",
              stroke: RainbowSky.ray,
              "stroke-width": "5",
              "stroke-linecap": "round"
            })
          ),
      RainbowOrder.map((color, arch) => {
        const radius = outer - arch * band
        const painted = options.painted(arch)
        const next = options.next === arch
        return h.g.key(`arch-${arch}`).children(
          h.path.attrs({
            d: arcPath(radius),
            fill: "none",
            stroke: Ink,
            "stroke-width": String(band + 4)
          }),
          h.path.class("transition-[stroke] duration-500 motion-reduce:transition-none").attrs({
            d: arcPath(radius),
            fill: "none",
            stroke: painted ? BasicInks[color] : Unpainted,
            "stroke-width": String(band - 4)
          }),
          !painted &&
            options.hint &&
            h.path.attrs({
              d: arcPath(radius),
              fill: "none",
              stroke: BasicInks[color],
              opacity: "0.28",
              "stroke-width": String(band - 4)
            }),
          next &&
            h.path.class("motion-safe:animate-pulse").attrs({
              d: arcPath(radius),
              fill: "none",
              stroke: Ink,
              "stroke-width": "4",
              "stroke-dasharray": "10 10",
              "stroke-linecap": "round"
            })
        )
      }),
      Cloud(h, cx - outer + 30),
      Cloud(h, cx + outer - 4)
    )
