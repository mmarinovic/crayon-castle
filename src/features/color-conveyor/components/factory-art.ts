import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { FactoryColors, PaintColors } from "../../../constants/color-conveyor.ts"
import type { Half, Machine, Marble } from "../../../engine/color-conveyor.ts"

const round = (value: number): string => value.toFixed(2)

const halfPath = (side: "left" | "right", r: number): string =>
  `M0 ${round(-r)}A${round(r)} ${round(r)} 0 0 ${side === "left" ? 0 : 1} 0 ${round(r)}Z`

const DotSpots: ReadonlyArray<readonly [number, number]> = [
  [0.5, -0.42],
  [0.48, 0.42],
  [0.2, 0.02],
  [0.78, 0.05]
]

const StripeRows: ReadonlyArray<number> = [-0.5, 0, 0.5]

const HalfPattern = <M>(h: Html.H<M>, half: Half, side: "left" | "right", r: number) => {
  const sign = side === "left" ? -1 : 1
  const thickness = r * 0.2
  return h.g.key(`${side}-pattern`).children(
    half.stripes === null
      ? null
      : h.g.key("stripes").children(
          StripeRows.map((row) => {
            const y = row * r
            const reach = Math.sqrt(Math.max(0, r * r - (Math.abs(y) + thickness / 2) ** 2))
            return h.line.key(String(row)).attrs({
              x1: round(sign * 1.5),
              y1: round(y),
              x2: round(sign * (reach - 1)),
              y2: round(y),
              stroke: PaintColors[half.stripes ?? "white"],
              "stroke-width": round(thickness)
            })
          })
        ),
    half.dots === null
      ? null
      : h.g.key("dots").children(
          DotSpots.map(([x, y], index) =>
            h.circle.key(String(index)).attrs({
              cx: round(sign * x * r),
              cy: round(y * r),
              r: round(r * 0.15),
              fill: PaintColors[half.dots ?? "white"],
              stroke: Ink,
              "stroke-width": round(Math.max(1, r * 0.04))
            })
          )
        )
  )
}

export const MarbleArt = <M>(h: Html.H<M>, marble: Marble, r: number) =>
  h.g.children(
    h.circle.key("left").attrs({ r: round(r), fill: PaintColors[marble.left.color] }),
    h.path.key("right").attrs({ d: halfPath("right", r), fill: PaintColors[marble.right.color] }),
    HalfPattern(h, marble.left, "left", r),
    HalfPattern(h, marble.right, "right", r),
    h.ellipse.key("shine").attrs({
      cx: round(-r * 0.38),
      cy: round(-r * 0.42),
      rx: round(r * 0.22),
      ry: round(r * 0.13),
      fill: "white",
      opacity: "0.75",
      transform: "rotate(-35)"
    }),
    h.circle.key("edge").attrs({ r: round(r), fill: "none", stroke: Ink, "stroke-width": round(Math.max(2, r * 0.1)) }),
    marble.capped
      ? h.g.key("cap").children(
          h.path.attrs({
            d: `M${round(r * 0.08)} ${round(-r * 1.12)}A${round(r * 1.12)} ${round(r * 1.12)} 0 0 1 ${round(r * 0.08)} ${round(r * 1.12)}Z`,
            fill: FactoryColors.cap,
            stroke: Ink,
            "stroke-width": round(Math.max(2, r * 0.1)),
            "stroke-linejoin": "round"
          }),
          h.circle.attrs({
            cx: round(r * 0.55),
            cy: "0",
            r: round(r * 0.14),
            fill: "white",
            stroke: Ink,
            "stroke-width": "2"
          })
        )
      : null
  )

const Tub = <M>(h: Html.H<M>, color: string) =>
  h.g.children(
    h.path.attrs({
      d: "M-34 -14h68l-8 44a6 6 0 0 1-6 5h-40a6 6 0 0 1-6-5z",
      fill: FactoryColors.metal,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    h.path.attrs({
      d: "M-38 -16c8-8 16 4 25-4s15 6 25-2 18 2 26 4v8h-76z",
      fill: color,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    h.path.attrs({
      d: "M-18 -8c0 10 7 12 7 20a7 7 0 0 1-14 0c0-6 7-10 7-20z",
      fill: color,
      stroke: Ink,
      "stroke-width": "4"
    }),
    h.path.attrs({
      d: "M14 -8c0 6 5 8 5 13a5 5 0 0 1-10 0c0-4 5-7 5-13z",
      fill: color,
      stroke: Ink,
      "stroke-width": "4"
    }),
    h.path.attrs({
      d: "M-26 -30q4-10 12-8 M2 -38q2-8 10-6",
      stroke: color,
      "stroke-width": "6",
      "stroke-linecap": "round",
      fill: "none"
    })
  )

const Stamp = <M>(h: Html.H<M>, color: string) =>
  h.g.children(
    h.circle.attrs({ cx: "0", cy: "-34", r: "10", fill: FactoryColors.spring, stroke: Ink, "stroke-width": "5" }),
    h.rect.attrs({
      x: "-6",
      y: "-26",
      width: "12",
      height: "20",
      fill: FactoryColors.rail,
      stroke: Ink,
      "stroke-width": "5"
    }),
    h.rect.attrs({
      x: "-32",
      y: "-8",
      width: "64",
      height: "18",
      rx: "6",
      fill: FactoryColors.rail,
      stroke: Ink,
      "stroke-width": "5"
    }),
    h.rect.attrs({
      x: "-30",
      y: "10",
      width: "60",
      height: "10",
      rx: "4",
      fill: color,
      stroke: Ink,
      "stroke-width": "4"
    }),
    ...[-20, 0, 20].map((x) =>
      h.circle.key(`d${x}`).attrs({ cx: String(x), cy: "32", r: "7", fill: color, stroke: Ink, "stroke-width": "4" })
    )
  )

const Roller = <M>(h: Html.H<M>, color: string) =>
  h.g.children(
    h.path.attrs({
      d: "M30 -2v-24h-30v-12",
      fill: "none",
      stroke: Ink,
      "stroke-width": "6",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    }),
    h.rect.attrs({
      x: "-6",
      y: "-48",
      width: "12",
      height: "16",
      rx: "5",
      fill: FactoryColors.spring,
      stroke: Ink,
      "stroke-width": "5"
    }),
    h.rect.attrs({
      x: "-36",
      y: "-2",
      width: "72",
      height: "30",
      rx: "14",
      fill: "white",
      stroke: Ink,
      "stroke-width": "5"
    }),
    ...[-20, -2, 16].map((x) =>
      h.rect.key(`s${x}`).attrs({ x: String(x), y: "0", width: "9", height: "26", fill: color })
    ),
    h.rect.attrs({
      x: "-36",
      y: "-2",
      width: "72",
      height: "30",
      rx: "14",
      fill: "none",
      stroke: Ink,
      "stroke-width": "5"
    }),
    h.path.attrs({ d: "M-34 38h68", stroke: color, "stroke-width": "8", "stroke-linecap": "round" })
  )

const Cap = <M>(h: Html.H<M>) =>
  h.g.children(
    h.path.attrs({ d: "M-30 -30v52", stroke: Ink, "stroke-width": "5", "stroke-dasharray": "6 6" }),
    h.path.attrs({
      d: "M-24 -36a36 36 0 0 1 0 72z",
      fill: FactoryColors.cap,
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    h.circle.attrs({ cx: "-6", cy: "0", r: "7", fill: "white", stroke: Ink, "stroke-width": "4" }),
    h.path.attrs({
      d: "M-14 -22q8 -4 14 2",
      stroke: "white",
      "stroke-width": "5",
      "stroke-linecap": "round",
      fill: "none"
    })
  )

const Sensor = <M>(h: Html.H<M>, color: string) =>
  h.g.children(
    h.path.attrs({
      d: "M-40 6q40-44 80 0q-40 44-80 0z",
      fill: "white",
      stroke: Ink,
      "stroke-width": "5",
      "stroke-linejoin": "round"
    }),
    h.circle.attrs({ cx: "0", cy: "6", r: "16", fill: color, stroke: Ink, "stroke-width": "5" }),
    h.circle.attrs({ cx: "0", cy: "6", r: "6", fill: Ink }),
    h.circle.attrs({ cx: "-5", cy: "1", r: "3", fill: "white" }),
    h.path.attrs({
      d: "M0 -44l-12 12h7v8h10v-8h7z",
      fill: color,
      stroke: Ink,
      "stroke-width": "4",
      "stroke-linejoin": "round"
    })
  )

export const MachineArt = <M>(h: Html.H<M>, machine: Machine) => {
  switch (machine.kind) {
    case "dip":
      return Tub(h, PaintColors[machine.color])
    case "dots":
      return Stamp(h, PaintColors[machine.color])
    case "stripes":
      return Roller(h, PaintColors[machine.color])
    case "cap":
      return Cap(h)
    case "sensor":
      return Sensor(h, PaintColors[machine.color])
  }
}

export const MachineIcon = <M>(h: Html.H<M>, machine: Machine, size: string) =>
  h.svg.class(size).attrs({ viewBox: "-52 -52 104 104", "aria-hidden": "true" }).children(MachineArt(h, machine))
