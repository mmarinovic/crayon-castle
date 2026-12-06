import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { SnowTrims } from "../../../constants/snowman-stack.ts"

const base = 288
const overlap = 0.86
const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" } as const

export const BallArt = <M>(h: Html.H<M>) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      h.circle.attrs({ cx: "50", cy: "50", r: "46", fill: SnowTrims.snow, ...outline, "stroke-width": "4" }),
      h.path.attrs({ d: "M20 70a40 40 0 0 0 60 6a46 46 0 0 1-60-6z", fill: SnowTrims.shade }),
      h.circle.attrs({ cx: "34", cy: "32", r: "7", fill: SnowTrims.shade })
    )

export interface SnowmanArtOptions {
  readonly sizes: ReadonlyArray<number>
  readonly total: number
  readonly scarf: string | null
  readonly dressed: boolean
  readonly next: number | null
}

export const SnowmanArt = <M>(h: Html.H<M>, options: SnowmanArtOptions) => {
  const scale = Math.min(58, 230 / Math.max(1, options.total * 2 * overlap))
  const radii = options.sizes.map((size) => size * scale)
  const centers: Array<number> = []
  radii.forEach((radius, index) => {
    const below = centers[index - 1]
    const belowRadius = radii[index - 1] ?? 0
    centers.push(below === undefined ? base - radius : below - belowRadius * overlap - radius * overlap)
  })
  const nextRadius = options.next === null ? null : options.next * scale
  const lastCenter = centers.at(-1)
  const lastRadius = radii.at(-1) ?? 0
  const nextY =
    nextRadius === null
      ? base
      : lastCenter === undefined
        ? base - nextRadius
        : lastCenter - lastRadius * overlap - nextRadius * overlap
  const topIndex = radii.length - 1
  const topRadius = radii[topIndex] ?? 0
  const topY = centers[topIndex] ?? base
  const armIndex = radii.length >= 3 ? 1 : 0
  const armRadius = radii[armIndex] ?? 0
  const armY = centers[armIndex] ?? base
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 200 300", "aria-hidden": "true" })
    .children(
      h.ellipse.key("ground").attrs({
        cx: "100",
        cy: String(base + 2),
        rx: "92",
        ry: "9",
        fill: SnowTrims.ground,
        ...outline
      }),
      nextRadius !== null &&
        h.circle.key(`next-${radii.length}`).attrs({
          cx: "100",
          cy: String(nextY),
          r: String(nextRadius),
          fill: "none",
          stroke: Ink,
          "stroke-width": "3",
          "stroke-dasharray": "8 8",
          opacity: "0.45"
        }),
      options.dressed &&
        radii.length > 1 &&
        h.path.key("arms").attrs({
          d: `M${100 - armRadius * 0.9} ${armY - 4}l-${armRadius * 0.7} -${armRadius * 0.6} M${100 - armRadius * 1.3} ${armY - armRadius * 0.38}l-10 -2 M${100 + armRadius * 0.9} ${armY - 4}l${armRadius * 0.7} -${armRadius * 0.6} M${100 + armRadius * 1.3} ${armY - armRadius * 0.38}l4 -9`,
          fill: "none",
          stroke: SnowTrims.stick,
          "stroke-width": "5",
          "stroke-linecap": "round"
        }),
      radii.map((radius, index) =>
        h.g
          .key(`ball-${index}`)
          .class("motion-safe:animate-swirl [transform-box:fill-box] origin-center")
          .children(
            h.circle.attrs({
              cx: "100",
              cy: String(centers[index] ?? base),
              r: String(radius),
              fill: SnowTrims.snow,
              ...outline
            }),
            h.path.attrs({
              d: `M${100 - radius * 0.6} ${(centers[index] ?? base) + radius * 0.4}a${radius * 0.8} ${radius * 0.8} 0 0 0 ${radius * 1.2} ${radius * 0.12}a${radius} ${radius} 0 0 1 ${-radius * 1.2} ${-radius * 0.12}z`,
              fill: SnowTrims.shade
            }),
            options.dressed &&
              index < topIndex &&
              index > 0 &&
              h.g.children(
                h.circle.attrs({
                  cx: "100",
                  cy: String((centers[index] ?? base) - radius * 0.3),
                  r: "4",
                  fill: SnowTrims.coal
                }),
                h.circle.attrs({
                  cx: "100",
                  cy: String((centers[index] ?? base) + radius * 0.15),
                  r: "4",
                  fill: SnowTrims.coal
                })
              )
          )
      ),
      options.scarf !== null &&
        radii.length > 1 &&
        h.g.key("scarf").children(
          h.path.attrs({
            d: `M${100 + topRadius * 0.4} ${topY + topRadius * 0.7}l${topRadius * 0.25} ${topRadius * 0.9}h${topRadius * 0.35}l-${topRadius * 0.15} -${topRadius * 0.95}z`,
            fill: options.scarf,
            ...outline,
            "stroke-width": "3"
          }),
          h.rect.attrs({
            x: String(100 - topRadius * 0.95),
            y: String(topY + topRadius * 0.62),
            width: String(topRadius * 1.9),
            height: String(Math.max(8, topRadius * 0.32)),
            rx: "5",
            fill: options.scarf,
            ...outline,
            "stroke-width": "3"
          })
        ),
      options.dressed &&
        h.g.key("face").children(
          h.circle.attrs({
            cx: String(100 - topRadius * 0.32),
            cy: String(topY - topRadius * 0.2),
            r: "4.5",
            fill: SnowTrims.coal
          }),
          h.circle.attrs({
            cx: String(100 + topRadius * 0.32),
            cy: String(topY - topRadius * 0.2),
            r: "4.5",
            fill: SnowTrims.coal
          }),
          h.path.attrs({
            d: `M100 ${topY + 2}l${topRadius * 0.7} 5-${topRadius * 0.7} 6z`,
            fill: SnowTrims.carrot,
            ...outline,
            "stroke-width": "2.5"
          }),
          h.path.attrs({
            d: `M${100 - topRadius * 0.7} ${topY - topRadius * 0.78}h${topRadius * 1.4} M${100 - topRadius * 0.48} ${topY - topRadius * 0.8}v-${topRadius * 0.9}h${topRadius * 0.96}v${topRadius * 0.9}`,
            fill: SnowTrims.hat,
            stroke: Ink,
            "stroke-width": "6",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          }),
          h.rect.attrs({
            x: String(100 - topRadius * 0.48),
            y: String(topY - topRadius * 1.0),
            width: String(topRadius * 0.96),
            height: String(Math.max(5, topRadius * 0.18)),
            fill: SnowTrims.band
          })
        )
    )
}
