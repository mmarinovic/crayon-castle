import type { Html } from "@effect/ui/html"
import { animate } from "../../../components/game-kit/motion.ts"
import { Ink } from "../../../constants/brand.ts"
import { FlowerInks, GardenTrims } from "../../../constants/flowerbed.ts"
import type { Flower } from "../../../engine/flowerbed.ts"

const outline = { stroke: Ink, "stroke-width": "2.5", "stroke-linejoin": "round" } as const

const stemOf = (flower: Flower, open: boolean): number => (flower.tall ? (open ? 82 : 58) : open ? 40 : 28)

const Petals = <M>(h: Html.H<M>, ink: string) =>
  h.g.children(
    Array.from({ length: 6 }, (_, index) =>
      h.ellipse.key(`petal-${index}`).attrs({
        cx: "0",
        cy: "-10",
        rx: "6.5",
        ry: "10",
        fill: ink,
        ...outline,
        transform: `rotate(${index * 60})`
      })
    ),
    h.circle.attrs({ cx: "0", cy: "0", r: "6.5", fill: GardenTrims.center, ...outline }),
    h.circle.attrs({ cx: "-1.5", cy: "-1.5", r: "1.4", fill: GardenTrims.centerDot })
  )

const Bud = <M>(h: Html.H<M>, ink: string) =>
  h.g.children(
    h.path.attrs({ d: "M0 -14c8 4 9 12 0 16-9-4-8-12 0-16z", fill: ink, ...outline }),
    h.path.attrs({
      d: "M-6 0c2 3 10 3 12 0",
      fill: "none",
      stroke: GardenTrims.stem,
      "stroke-width": "3",
      "stroke-linecap": "round"
    })
  )

export interface FlowerShapeOptions {
  readonly flower: Flower
  readonly open: boolean
  readonly x: number
  readonly base: number
  readonly delay: number
}

export const FlowerShape = <M>(h: Html.H<M>, options: FlowerShapeOptions) => {
  const stem = stemOf(options.flower, options.open)
  const ink = FlowerInks[options.flower.color]
  const top = options.base - stem
  return h.g.attrs({ transform: `translate(${options.x} 0)` }).children(
    h.g
      .key(options.open ? "open" : "bud")
      .class("[transform-box:fill-box] origin-bottom")
      .onMount(animate(options.open ? "rise" : "pop", options.delay))
      .children(
        h.path.attrs({
          d: `M0 ${options.base}V${top}`,
          stroke: GardenTrims.stem,
          "stroke-width": "4",
          "stroke-linecap": "round"
        }),
        h.path.attrs({
          d: `M0 ${options.base - stem * 0.35}c-10-2-14-8-14-12 6 0 12 4 14 8z M0 ${options.base - stem * 0.55}c10-2 14-8 14-12-6 0-12 4-14 8z`,
          fill: GardenTrims.leaf,
          stroke: Ink,
          "stroke-width": "1.8",
          "stroke-linejoin": "round"
        }),
        h.g.attrs({ transform: `translate(0 ${top})` }).children(options.open ? Petals(h, ink) : Bud(h, ink))
      )
  )
}

export const FlowerIcon = <M>(h: Html.H<M>, flower: Flower) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "-20 0 40 100", "aria-hidden": "true" })
    .children(FlowerShape(h, { flower, open: true, x: 0, base: 98, delay: 0 }))

export const AskIcon = <M>(h: Html.H<M>) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "-20 0 40 100", "aria-hidden": "true" })
    .children(
      h.circle.attrs({
        cx: "0",
        cy: "60",
        r: "16",
        fill: GardenTrims.ask,
        stroke: Ink,
        "stroke-width": "2.5",
        "stroke-dasharray": "5 4"
      }),
      h.svgText
        .class("font-display")
        .attrs({
          x: "0",
          y: "61",
          "text-anchor": "middle",
          "dominant-baseline": "central",
          "font-size": "22",
          "font-weight": "800",
          fill: Ink
        })
        .children("?")
    )

const slotWidth = 50

export interface PlanterArtOptions {
  readonly plan: ReadonlyArray<Flower>
  readonly planted: number
  readonly open: boolean
}

export const PlanterArt = <M>(h: Html.H<M>, options: PlanterArtOptions) => {
  const width = options.plan.length * slotWidth + 24
  const soil = 112
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: `0 0 ${width} 160`, "aria-hidden": "true" })
    .children(
      h.path.attrs({
        d: `M4 ${soil}h${width - 8}l-12 44H16z`,
        fill: GardenTrims.planter,
        ...outline,
        "stroke-width": "3.5"
      }),
      h.rect.attrs({
        x: "2",
        y: String(soil - 6),
        width: String(width - 4),
        height: "14",
        rx: "6",
        fill: GardenTrims.soil,
        ...outline,
        "stroke-width": "3.5"
      }),
      h.path.attrs({
        d: `M14 ${soil + 22}h${width - 28}`,
        stroke: GardenTrims.planterRim,
        "stroke-width": "3",
        "stroke-linecap": "round"
      }),
      options.plan.map((flower, index) => {
        const x = 12 + slotWidth * index + slotWidth / 2
        return index < options.planted
          ? h.g
              .key(`flower-${index}`)
              .children(
                FlowerShape(h, { flower, open: options.open, x, base: soil - 2, delay: options.open ? index * 140 : 0 })
              )
          : h.ellipse
              .key(`hole-${index}`)
              .class(index === options.planted && "motion-safe:animate-pulse")
              .attrs({
                cx: String(x),
                cy: String(soil),
                rx: "12",
                ry: "4",
                fill: GardenTrims.hole
              })
      })
    )
}
