import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { BasicInks, Unpainted } from "../../../constants/basic-colors.ts"
import { ButterflyBody, WingShapes } from "../../../constants/butterfly-wings.ts"
import type { WingArea } from "../../../constants/butterfly-wings.ts"
import type { Butterfly } from "../../../engine/butterfly-wings.ts"
import { animate } from "../../../components/game-kit/motion.ts"

export interface ButterflyArtOptions<M> {
  readonly butterfly: Butterfly
  readonly painted: ReadonlyArray<string>
  readonly missed: string | null
  readonly oops: number
  readonly tap: ((area: WingArea) => M) | null
  readonly label: (area: WingArea) => string
}

const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" } as const

const Wing = <M>(
  h: Html.H<M>,
  butterfly: Butterfly,
  paint: (area: WingArea) => string,
  hint: { readonly area: string | null; readonly count: number } = { area: null, count: 0 }
) =>
  butterfly.areas.map((area) => {
    const path = h.path
      .key(`${area}-${hint.area === area ? hint.count : 0}`)
      .class("[transform-box:fill-box] origin-center")
      .attrs({ d: WingShapes[area].d, fill: paint(area), ...outline })
    return hint.area === area ? path.onMount(animate("wobble")) : path
  })

const TapWing = <M>(h: Html.H<M>, options: ButterflyArtOptions<M>, tap: (area: WingArea) => M) =>
  options.butterfly.areas.map((area) => {
    const painted = options.painted.includes(area)
    const color = options.butterfly.colors[area]
    return h.g
      .key(`${area}-${options.missed === area ? options.oops : 0}`)
      .class(
        "cursor-pointer [transform-box:fill-box] origin-center",
        options.missed === area && "motion-safe:animate-swirl"
      )
      .attrs({ role: "button", "aria-label": options.label(area) })
      .on("click", tap(area))
      .children(
        h.path.class("transition-[fill] duration-300 motion-reduce:transition-none").attrs({
          d: WingShapes[area].d,
          fill: painted && color !== undefined ? BasicInks[color] : Unpainted,
          ...outline,
          "stroke-dasharray": painted ? "none" : "6 5"
        })
      )
  })

export const ButterflyArt = <M>(h: Html.H<M>, options: ButterflyArtOptions<M>) => {
  const colorOf = (area: WingArea): string => {
    const color = options.butterfly.colors[area]
    return color === undefined ? Unpainted : BasicInks[color]
  }
  const done = options.tap === null
  return h.svg
    .class("size-full overflow-visible")
    .attr("viewBox", "0 0 200 160")
    .attr("aria-hidden", done ? "true" : undefined)
    .children(
      h.g.key("left").children(Wing(h, options.butterfly, colorOf, { area: options.missed, count: options.oops })),
      h.g
        .key("right")
        .attr("transform", "translate(200 0) scale(-1 1)")
        .children(options.tap === null ? Wing(h, options.butterfly, colorOf) : TapWing(h, options, options.tap)),
      h.path.attrs({
        d: "M94 40c-6-14-14-22-22-26 M106 40c6-14 14-22 22-26",
        fill: "none",
        stroke: ButterflyBody.feeler,
        "stroke-width": "3.5",
        "stroke-linecap": "round"
      }),
      h.circle.attrs({ cx: "72", cy: "14", r: "4", fill: ButterflyBody.feeler }),
      h.circle.attrs({ cx: "128", cy: "14", r: "4", fill: ButterflyBody.feeler }),
      h.path.attrs({
        d: "M100 48c8 0 9 12 9 44s-3 50-9 50-9-18-9-50 1-44 9-44z",
        fill: ButterflyBody.body,
        ...outline
      }),
      h.circle.attrs({ cx: "100", cy: "44", r: "10", fill: ButterflyBody.body, ...outline }),
      h.circle.attrs({ cx: "96.5", cy: "42", r: "2", fill: Unpainted }),
      h.circle.attrs({ cx: "103.5", cy: "42", r: "2", fill: Unpainted })
    )
}
