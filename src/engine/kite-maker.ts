import { AppConfig } from "../config.ts"
import { Ink } from "../constants/brand.ts"
import { BowInks, KiteInks, KiteTrims } from "../constants/kite-maker.ts"
import type { BowColor, KiteColor, KitePattern, KiteShape } from "../constants/kite-maker.ts"
import type { Point } from "./geometry.ts"
import { svgDocument, svgPart } from "./svg-parts.ts"
import type { SvgPart } from "./svg-parts.ts"

const Config = AppConfig.kiteMaker

export interface PanelPaint {
  readonly color: KiteColor
  readonly pattern: KitePattern
}

export interface KiteFlight {
  readonly x: number
  readonly y: number
  readonly tilt: number
}

const Outlines: Readonly<Record<KiteShape, ReadonlyArray<Point>>> = {
  diamond: [
    { x: 100, y: 8 },
    { x: 172, y: 78 },
    { x: 100, y: 192 },
    { x: 28, y: 78 }
  ],
  delta: [
    { x: 100, y: 14 },
    { x: 186, y: 170 },
    { x: 100, y: 150 },
    { x: 14, y: 170 }
  ],
  hexagon: [
    { x: 100, y: 10 },
    { x: 176, y: 52 },
    { x: 176, y: 136 },
    { x: 100, y: 178 },
    { x: 24, y: 136 },
    { x: 24, y: 52 }
  ]
}

const Hubs: Readonly<Record<KiteShape, Point>> = {
  diamond: { x: 100, y: 78 },
  delta: { x: 100, y: 112 },
  hexagon: { x: 100, y: 94 }
}

export const kiteOutline = (shape: KiteShape): ReadonlyArray<Point> => Outlines[shape]

export const kiteHub = (shape: KiteShape): Point => Hubs[shape]

export const kitePanels = (shape: KiteShape): ReadonlyArray<ReadonlyArray<Point>> => {
  const outline = Outlines[shape]
  const hub = kiteHub(shape)
  if (shape === "delta") {
    const [top, right, notch, left] = outline
    return top === undefined || right === undefined || notch === undefined || left === undefined
      ? []
      : [
          [top, hub, left],
          [top, right, hub],
          [hub, right, notch, left]
        ]
  }
  return outline.map((point, index) => [hub, point, outline[(index + 1) % outline.length] ?? point])
}

export const panelCount = (shape: KiteShape): number => kitePanels(shape).length

const Tails: Readonly<Record<KiteShape, Point>> = {
  diamond: { x: 100, y: 192 },
  delta: { x: 100, y: 150 },
  hexagon: { x: 100, y: 178 }
}

export const kiteTail = (shape: KiteShape): Point => Tails[shape]

export const blankPanels = (shape: KiteShape): ReadonlyArray<PanelPaint | null> =>
  Array.from({ length: panelCount(shape) }, () => null)

export const paintPanel = (
  panels: ReadonlyArray<PanelPaint | null>,
  index: number,
  paint: PanelPaint
): ReadonlyArray<PanelPaint | null> => panels.map((panel, at) => (at === index ? paint : panel))

export const allPainted = (panels: ReadonlyArray<PanelPaint | null>): boolean =>
  panels.length > 0 && panels.every((panel) => panel !== null)

export const paintedCount = (panels: ReadonlyArray<PanelPaint | null>): number =>
  panels.filter((panel) => panel !== null).length

export const addBow = (bows: ReadonlyArray<BowColor>, bow: BowColor): ReadonlyArray<BowColor> =>
  bows.length >= Config.maxBows ? bows : [...bows, bow]

export const removeBow = (bows: ReadonlyArray<BowColor>): ReadonlyArray<BowColor> => bows.slice(0, -1)

export const canFly = (panels: ReadonlyArray<PanelPaint | null>, bows: ReadonlyArray<BowColor>): boolean =>
  allPainted(panels) && bows.length > 0

export const flightAt = (gust: number): KiteFlight => {
  if (gust <= 0) {
    return { x: 50, y: 78, tilt: 0 }
  }
  const climb = Math.min(1, gust / 3)
  const sway = Math.sin(gust * 1.7)
  return {
    x: Number((50 + sway * 16).toFixed(2)),
    y: Number((70 - climb * 46 + Math.cos(gust * 2.3) * 4).toFixed(2)),
    tilt: Number((sway * 14).toFixed(2))
  }
}

export const tailWave = (bows: number, gust: number): ReadonlyArray<Point> =>
  Array.from({ length: bows + 2 }, (_, index) => ({
    x: Number((Math.sin(gust * 1.3 + index * 1.1) * (6 + index * 3)).toFixed(2)),
    y: index * 26
  }))

export const flightDone = (gust: number): boolean => gust >= Config.gusts

export interface KiteLook {
  readonly shape: KiteShape
  readonly panels: ReadonlyArray<PanelPaint | null>
  readonly bows: ReadonlyArray<BowColor>
  readonly tail: boolean
  readonly gust: number
}

export interface KiteBow {
  readonly at: Point
  readonly parts: ReadonlyArray<SvgPart>
}

export interface KiteDrawing {
  readonly height: number
  readonly defs: SvgPart
  readonly tail: SvgPart | null
  readonly panels: ReadonlyArray<ReadonlyArray<SvgPart>>
  readonly frame: ReadonlyArray<SvgPart>
  readonly bows: ReadonlyArray<KiteBow>
}

const pointsOf = (polygon: ReadonlyArray<Point>): string => polygon.map((point) => `${point.x},${point.y}`).join(" ")

export const kitePatternId = (prefix: string, pattern: KitePattern): string => `${prefix}-${pattern}`

export const kiteHeight = (tail: boolean, bows: number): number => (tail ? 220 + Math.max(2, bows + 1) * 26 : 200)

export const kitePatternDefs = (prefix: string): SvgPart =>
  svgPart(
    "defs",
    {},
    svgPart(
      "pattern",
      { id: kitePatternId(prefix, "dots"), width: "18", height: "18", patternUnits: "userSpaceOnUse" },
      svgPart("circle", { cx: "5", cy: "5", r: "3.4", fill: KiteTrims.patternInk }),
      svgPart("circle", { cx: "14", cy: "14", r: "3.4", fill: KiteTrims.patternInk })
    ),
    svgPart(
      "pattern",
      {
        id: kitePatternId(prefix, "stripes"),
        width: "16",
        height: "16",
        patternUnits: "userSpaceOnUse",
        patternTransform: "rotate(35)"
      },
      svgPart("rect", { x: "0", y: "0", width: "6", height: "16", fill: KiteTrims.patternInk })
    ),
    svgPart(
      "pattern",
      { id: kitePatternId(prefix, "zigzag"), width: "20", height: "14", patternUnits: "userSpaceOnUse" },
      svgPart("path", {
        d: "M0 9l5-5 5 5 5-5 5 5",
        fill: "none",
        stroke: KiteTrims.patternInk,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      })
    )
  )

export const kiteSwatchParts = (color: KiteColor, pattern: KitePattern, prefix: string): ReadonlyArray<SvgPart> => [
  kitePatternDefs(prefix),
  svgPart("circle", { cx: "20", cy: "20", r: "17", fill: KiteInks[color], stroke: Ink, "stroke-width": "3" }),
  ...(pattern === "plain"
    ? []
    : [svgPart("circle", { cx: "20", cy: "20", r: "15.5", fill: `url(#${kitePatternId(prefix, pattern)})` })])
]

const bowParts = (bow: BowColor): ReadonlyArray<SvgPart> => [
  svgPart("path", {
    d: "M0 0l-13-8v16z M0 0l13-8v16z",
    fill: BowInks[bow],
    stroke: Ink,
    "stroke-width": "2.5",
    "stroke-linejoin": "round"
  }),
  svgPart("circle", { cx: "0", cy: "0", r: "3.5", fill: BowInks[bow], stroke: Ink, "stroke-width": "2.5" })
]

export const drawKite = (look: KiteLook, prefix: string): KiteDrawing => {
  const outline = kiteOutline(look.shape)
  const hub = kiteHub(look.shape)
  const tailTop = kiteTail(look.shape)
  const wave = tailWave(look.bows.length, look.gust).map((point) => ({
    x: tailTop.x + point.x,
    y: tailTop.y + point.y
  }))
  const tailPath = wave.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ")
  return {
    height: kiteHeight(look.tail, look.bows.length),
    defs: kitePatternDefs(prefix),
    tail: look.tail
      ? svgPart("path", {
          d: tailPath,
          fill: "none",
          stroke: KiteTrims.string,
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        })
      : null,
    panels: kitePanels(look.shape).map((polygon, index) => {
      const paint = look.panels[index] ?? null
      const body = svgPart("polygon", {
        points: pointsOf(polygon),
        fill: paint === null ? KiteTrims.blank : KiteInks[paint.color],
        stroke: Ink,
        "stroke-width": "3",
        "stroke-linejoin": "round"
      })
      return paint === null || paint.pattern === "plain"
        ? [body]
        : [
            body,
            svgPart("polygon", {
              points: pointsOf(polygon),
              fill: `url(#${kitePatternId(prefix, paint.pattern)})`,
              "pointer-events": "none"
            })
          ]
    }),
    frame: [
      svgPart("polygon", {
        points: pointsOf(outline),
        fill: "none",
        stroke: Ink,
        "stroke-width": "4.5",
        "stroke-linejoin": "round",
        "pointer-events": "none"
      }),
      svgPart("path", {
        d: outline.map((point) => `M${hub.x} ${hub.y}L${point.x} ${point.y}`).join(" "),
        stroke: KiteTrims.spar,
        "stroke-width": "2",
        opacity: "0.55",
        "pointer-events": "none"
      })
    ],
    bows: look.tail ? look.bows.map((bow, index) => ({ at: wave[index + 1] ?? tailTop, parts: bowParts(bow) })) : []
  }
}

const cloudPath = (x: number, y: number, scale: number): string =>
  `M${x} ${y}a${12 * scale} ${12 * scale} 0 0 1 ${22 * scale} -${8 * scale}a${16 * scale} ${16 * scale} 0 0 1 ${30 * scale} ${4 * scale}a${10 * scale} ${10 * scale} 0 0 1 ${4 * scale} ${18 * scale}h-${56 * scale}a${8 * scale} ${8 * scale} 0 0 1 0 -${14 * scale}z`

export const skyParts: ReadonlyArray<SvgPart> = [
  svgPart("circle", { cx: "350", cy: "48", r: "24", fill: KiteTrims.sun, stroke: Ink, "stroke-width": "2.5" }),
  ...[
    [40, 60, 1],
    [230, 96, 0.8],
    [120, 140, 0.6]
  ].map(([x = 0, y = 0, scale = 1]) =>
    svgPart("path", {
      d: cloudPath(x, y, scale),
      fill: KiteTrims.cloud,
      stroke: Ink,
      "stroke-width": "2",
      opacity: "0.95"
    })
  ),
  svgPart("path", {
    d: "M0 262c60-30 120-30 190-8s150 12 210-14V300H0z",
    fill: KiteTrims.hill,
    stroke: Ink,
    "stroke-width": "2.5"
  }),
  svgPart("path", { d: "M0 285c80-18 160-14 230 0s120 4 170-8V300H0z", fill: KiteTrims.hillDark })
]

export const kiteParts = (drawing: KiteDrawing): ReadonlyArray<SvgPart> => [
  drawing.defs,
  ...(drawing.tail === null ? [] : [drawing.tail]),
  ...drawing.panels.flat(),
  ...drawing.frame,
  ...drawing.bows.map((bow) => svgPart("g", { transform: `translate(${bow.at.x} ${bow.at.y})` }, ...bow.parts))
]

export const kiteSvg = (look: KiteLook, size: number): string => {
  const drawing = drawKite({ ...look, tail: true }, "saved")
  const scale = Math.min(1.1, 330 / drawing.height)
  const left = 200 - 100 * scale
  const top = -88
  return svgDocument("0 -100 400 400", size, [
    svgPart(
      "defs",
      {},
      svgPart(
        "linearGradient",
        { id: "saved-sky", x1: "0", y1: "0", x2: "0", y2: "1" },
        svgPart("stop", { offset: "0", "stop-color": KiteTrims.sky }),
        svgPart("stop", { offset: "1", "stop-color": KiteTrims.skyLow })
      )
    ),
    svgPart("rect", { x: "0", y: "-100", width: "400", height: "400", fill: "url(#saved-sky)" }),
    ...skyParts,
    svgPart("path", {
      d: `M140 300Q${left - 20} 170 200 ${top + kiteHub(look.shape).y * scale}`,
      fill: "none",
      stroke: KiteTrims.string,
      "stroke-width": "2"
    }),
    svgPart("g", { transform: `translate(${left} ${top}) scale(${scale})` }, ...kiteParts(drawing))
  ])
}
