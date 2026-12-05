import type { Html } from "@effect/ui/html"
import { Ink } from "../../../constants/brand.ts"
import { ThingTrims } from "../../../constants/real-colors.ts"
import type { RealThing } from "../../../constants/real-colors.ts"

interface Trim {
  readonly d: string
  readonly fill?: string
  readonly line?: string
  readonly width?: number
}

interface ThingShape {
  readonly under: ReadonlyArray<Trim>
  readonly body: ReadonlyArray<string>
  readonly over: ReadonlyArray<Trim>
}

const dot = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

const sunRays = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 4
  const side = Math.PI / 14
  const at = (radius: number, turn: number) =>
    `${(50 + radius * Math.cos(angle + turn)).toFixed(1)} ${(50 + radius * Math.sin(angle + turn)).toFixed(1)}`
  return `M${at(28, -side)}L${at(45, 0)}L${at(28, side)}z`
}).join(" ")

const Shapes: Readonly<Record<RealThing, ThingShape>> = {
  strawberry: {
    under: [],
    body: ["M50 90C28 78 14 58 16 42c2-14 16-20 34-14 18-6 32 0 34 14 2 16-12 36-34 48z"],
    over: [
      {
        d: [dot(36, 46, 2.6), dot(64, 46, 2.6), dot(50, 56, 2.6), dot(40, 68, 2.6), dot(60, 68, 2.6)].join(" "),
        fill: ThingTrims.seed
      },
      {
        d: "M28 28c6 2 12 2 16-2-2-6 2-12 6-14 4 2 8 8 6 14 4 4 10 4 16 2-4 8-12 12-22 12s-18-4-22-12z",
        fill: ThingTrims.leaf
      }
    ]
  },
  apple: {
    under: [],
    body: ["M50 30c-10-8-36-6-36 22 0 22 16 40 28 40 4 0 6-2 8-2s4 2 8 2c12 0 28-18 28-40 0-28-26-30-36-22z"],
    over: [
      { d: "M50 30c0-8 2-14 6-20", line: ThingTrims.stem, width: 6 },
      { d: "M56 20c6-10 18-12 26-8-6 10-16 12-26 8z", fill: ThingTrims.leaf }
    ]
  },
  carrot: {
    under: [{ d: "M24 28C14 22 10 12 12 6c6 2 12 8 14 16 0-10 4-16 10-18 2 8 0 16-6 22z", fill: ThingTrims.leaf }],
    body: ["M24 26c10-8 24-6 30 2l30 54c2 6-2 8-8 4L22 42c-6-6-6-12 2-16z"],
    over: [{ d: "M38 46l8-4 M52 60l8-5 M64 72l7-4", line: Ink, width: 3 }]
  },
  pumpkin: {
    under: [{ d: "M45 33c0-10 2-16 8-22l6 4c-4 4-6 10-6 18z", fill: ThingTrims.stem }],
    body: ["M50 32C22 32 10 46 10 62s14 28 40 28 40-12 40-28-12-30-40-30z"],
    over: [
      {
        d: "M50 34c-12 6-14 48 0 56 M50 34c12 6 14 48 0 56 M30 36c-12 10-12 44 2 52 M70 36c12 10 12 44-2 52",
        line: Ink,
        width: 3
      }
    ]
  },
  banana: {
    under: [],
    body: ["M14 26c4 32 28 56 66 54 6 0 8-6 2-8-28-2-48-22-56-50-2-6-12-4-12 4z"],
    over: [{ d: "M12 24l2-8 8 2-2 6z", fill: ThingTrims.stem }]
  },
  sun: {
    under: [],
    body: [sunRays, dot(50, 50, 24)],
    over: [
      { d: [dot(42, 46, 3), dot(58, 46, 3)].join(" "), fill: Ink },
      { d: "M41 56c5 5 13 5 18 0", line: Ink, width: 3.5 }
    ]
  },
  leaf: {
    under: [],
    body: ["M14 86C12 44 40 14 88 12c2 46-28 76-74 74z"],
    over: [{ d: "M14 86L70 30 M36 64l-2-16 M50 50l-2-14 M36 64l16 2 M50 50l14 2", line: Ink, width: 3 }]
  },
  frog: {
    under: [],
    body: [dot(36, 40, 12), dot(64, 40, 12), "M18 76c0-22 14-36 32-36s32 14 32 36c0 10-14 16-32 16s-32-6-32-16z"],
    over: [
      { d: [dot(36, 40, 6), dot(64, 40, 6)].join(" "), fill: ThingTrims.eye },
      { d: [dot(36, 41, 3), dot(64, 41, 3)].join(" "), fill: Ink },
      { d: "M34 66c8 6 24 6 32 0", line: Ink, width: 3.5 }
    ]
  },
  raindrop: {
    under: [],
    body: ["M50 8C38 30 20 46 20 64a30 30 0 0 0 60 0C80 46 62 30 50 8z"],
    over: [{ d: "M34 64c0-8 4-14 8-18", line: ThingTrims.eye, width: 5 }]
  },
  whale: {
    under: [{ d: "M48 28c-2-8-8-12-14-12 M48 28c2-8 8-12 14-12 M48 28V12", line: ThingTrims.water, width: 4 }],
    body: [
      "M80 56l14-14c2 8 0 16-6 20 6 4 8 12 6 20L80 68z",
      "M8 60c0-20 18-32 40-32s36 14 36 30c0 18-16 30-40 30-22 0-36-10-36-28z"
    ],
    over: [
      { d: dot(32, 54, 4), fill: Ink },
      { d: "M20 68c8 5 18 5 26 0", line: Ink, width: 3.5 }
    ]
  },
  grapes: {
    under: [
      { d: "M50 28c0-8 2-14 8-18", line: ThingTrims.stem, width: 5 },
      { d: "M54 20c6-8 18-10 24-6-6 8-16 10-24 6z", fill: ThingTrims.leaf }
    ],
    body: [
      dot(40, 38, 11),
      dot(60, 38, 11),
      dot(30, 56, 11),
      dot(50, 56, 11),
      dot(70, 56, 11),
      dot(40, 74, 11),
      dot(60, 74, 11),
      dot(50, 90, 9)
    ],
    over: []
  },
  eggplant: {
    under: [{ d: "M44 24l8-14", line: ThingTrims.stem, width: 5 }],
    body: ["M34 34c-16 14-20 36-8 50 12 12 34 10 46 0 10-10 8-24-2-32-10-8-16-10-20-20-4-6-10-6-16 2z"],
    over: [{ d: "M28 30c6-8 16-12 24-8 2 6 0 12-4 16-8-2-14-4-20-8z", fill: ThingTrims.leaf }]
  },
  pig: {
    under: [],
    body: [
      "M24 36L20 12l22 12z",
      "M76 36l4-24-22 12z",
      "M18 56a32 30 0 1 0 64 0a32 30 0 1 0-64 0z",
      "M36 66a14 10 0 1 0 28 0a14 10 0 1 0-28 0z"
    ],
    over: [{ d: [dot(38, 46, 4), dot(62, 46, 4), dot(45, 66, 2.6), dot(55, 66, 2.6)].join(" "), fill: Ink }]
  },
  acorn: {
    under: [{ d: "M50 26V12", line: ThingTrims.cap, width: 6 }],
    body: ["M26 46h48c0 26-10 40-24 46-14-6-24-20-24-46z", "M18 48c0-16 14-24 32-24s32 8 32 24z"],
    over: [{ d: "M28 36l6 8 M42 30l4 10 M58 30l-4 10 M72 36l-6 8", line: Ink, width: 3 }]
  }
}

const drawTrim = <M>(h: Html.H<M>, trim: Trim, key: string) =>
  trim.line === undefined
    ? h.path
        .key(key)
        .attrs({ d: trim.d, fill: trim.fill ?? Ink, stroke: Ink, "stroke-width": "3", "stroke-linejoin": "round" })
    : h.path.key(key).attrs({
        d: trim.d,
        fill: "none",
        stroke: trim.line,
        "stroke-width": String(trim.width ?? 3),
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })

export const ThingArt = <M>(h: Html.H<M>, thing: RealThing, paint: string) => {
  const shape = Shapes[thing]
  return h.svg
    .class("size-full overflow-visible")
    .attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" })
    .children(
      shape.under.map((trim, index) => drawTrim(h, trim, `under-${index}`)),
      shape.body.map((d, index) =>
        h.path
          .key(`body-${index}`)
          .class("transition-[fill] duration-500 motion-reduce:transition-none")
          .attrs({ d, fill: paint, stroke: Ink, "stroke-width": "4.5", "stroke-linejoin": "round" })
      ),
      shape.over.map((trim, index) => drawTrim(h, trim, `over-${index}`))
    )
}
