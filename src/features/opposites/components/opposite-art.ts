import type { Html } from "@effect/ui/html"
import { AppConfig } from "../../../config.ts"
import { Black, White } from "../../../constants/basic-colors.ts"
import { Ink } from "../../../constants/brand.ts"
import { OppositeInks } from "../../../constants/opposites.ts"
import type { OppositeKind } from "../../../constants/opposites.ts"
import { shadeAt, spanAt } from "../../../engine/opposites.ts"

const art = AppConfig.opposites.art

const BerrySlots: ReadonlyArray<readonly [number, number]> = [
  [50, 54],
  [37, 54],
  [63, 54],
  [24, 55],
  [76, 55],
  [43.5, 42],
  [56.5, 42],
  [30.5, 43],
  [69.5, 43],
  [50, 30],
  [37, 31],
  [63, 31]
]

const outline = { stroke: Ink, "stroke-width": "3.5", "stroke-linejoin": "round" } as const

const Ball = <M>(h: Html.H<M>, amount: number) => {
  const r = 44 * spanAt(art.size, amount)
  const cy = 94 - r
  return [
    h.circle.attrs({ cx: "50", cy: String(cy), r: String(r), fill: OppositeInks.ball, ...outline }),
    h.path.attrs({
      d: `M${50 - r} ${cy} Q50 ${cy + r * 0.5} ${50 + r} ${cy}`,
      fill: "none",
      stroke: White,
      "stroke-width": String(Math.max(2, r * 0.18)),
      "stroke-linecap": "round"
    }),
    h.circle.attrs({
      cx: String(50 - r * 0.4),
      cy: String(cy - r * 0.45),
      r: String(r * 0.16),
      fill: White,
      opacity: "0.6"
    })
  ]
}

const glassX = (y: number): readonly [number, number] => {
  const inset = ((y - 12) / 80) * 8
  return [22 + inset, 78 - inset]
}

const Glass = <M>(h: Html.H<M>, amount: number) => {
  const level = spanAt(art.fill, amount)
  const top = 92 - level * 80
  const [left, right] = glassX(top)
  const shape = "M22 12L78 12L70 92L30 92Z"
  return [
    h.path.attrs({ d: shape, fill: OppositeInks.glass }),
    level > 0 && h.path.attrs({ d: `M${left} ${top}L${right} ${top}L70 92L30 92Z`, fill: OppositeInks.juice }),
    h.path.attrs({ d: shape, fill: "none", ...outline }),
    h.path.attrs({ d: "M30 22L35 80", stroke: White, "stroke-width": "4", "stroke-linecap": "round", opacity: "0.7" })
  ]
}

const Bowl = <M>(h: Html.H<M>, amount: number) => {
  const count = Math.round(spanAt(art.count, amount))
  return [
    ...BerrySlots.slice(0, count).map(([x, y], index) =>
      h.g.key(String(index)).children(
        h.circle.attrs({
          cx: String(x),
          cy: String(y),
          r: "7",
          fill: OppositeInks.berry,
          ...outline,
          "stroke-width": "2.5"
        }),
        h.path.attrs({
          d: `M${x} ${y - 7}l2 -4`,
          stroke: OppositeInks.leaf,
          "stroke-width": "2.5",
          "stroke-linecap": "round"
        })
      )
    ),
    h.path.attrs({ d: "M10 60h80a40 30 0 0 1-80 0z", fill: OppositeInks.bowl, ...outline }),
    h.path.attrs({ d: "M22 72q28 14 56 0", fill: "none", stroke: White, "stroke-width": "3", opacity: "0.4" })
  ]
}

const Balloon = <M>(h: Html.H<M>, amount: number) => [
  h.path.attrs({
    d: "M50 70q-6 12 2 18t-2 10",
    fill: "none",
    stroke: Ink,
    "stroke-width": "2.5",
    "stroke-linecap": "round"
  }),
  h.ellipse.attrs({
    cx: "50",
    cy: "38",
    rx: "26",
    ry: "31",
    fill: shadeAt(OppositeInks.balloon, amount, White, Black, art.shade),
    ...outline
  }),
  h.path.attrs({
    d: "M45 74l5-6 5 6z",
    fill: shadeAt(OppositeInks.balloon, amount, White, Black, art.shade),
    ...outline,
    "stroke-width": "2.5"
  }),
  h.ellipse.attrs({ cx: "40", cy: "26", rx: "5", ry: "8", fill: White, opacity: "0.55" })
]

const Pencil = <M>(h: Html.H<M>, amount: number) => {
  const length = 86 * spanAt(art.length, amount)
  const start = 50 - length / 2
  const tip = Math.min(16, length * 0.35)
  const body = start + length - tip
  return [
    h.rect.attrs({
      x: String(start),
      y: "41",
      width: "9",
      height: "18",
      rx: "4",
      fill: OppositeInks.eraser,
      ...outline
    }),
    h.rect.attrs({
      x: String(start + 6),
      y: "41",
      width: String(Math.max(2, body - start - 6)),
      height: "18",
      fill: OppositeInks.pencil,
      ...outline
    }),
    h.path.attrs({ d: `M${body} 41L${body + tip} 50L${body} 59Z`, fill: OppositeInks.wood, ...outline }),
    h.path.attrs({ d: `M${body + tip * 0.62} 46.6L${body + tip} 50L${body + tip * 0.62} 53.4Z`, fill: Ink })
  ]
}

const Rope = <M>(h: Html.H<M>, amount: number) => {
  const width = spanAt(art.width, amount)
  const d = "M12 50C24 30 36 30 50 50S76 70 88 50"
  return [
    h.path.attrs({ d, fill: "none", stroke: Ink, "stroke-width": String(width + 6), "stroke-linecap": "round" }),
    h.path.attrs({
      d,
      fill: "none",
      stroke: OppositeInks.rope,
      "stroke-width": String(width),
      "stroke-linecap": "round"
    })
  ]
}

const Drawings = {
  size: Ball,
  fill: Glass,
  count: Bowl,
  shade: Balloon,
  length: Pencil,
  width: Rope
} as const

export const OppositeArt = <M>(h: Html.H<M>, kind: OppositeKind, amount: number) =>
  h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(Drawings[kind](h, amount))
