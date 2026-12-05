import { heartPolygon, pointInPolygon, polygonArea, signedArea, starPolygon, clamp } from "./geometry.ts"
import type { Point, Polygon } from "./geometry.ts"
import { hexToRgb, rgbToHex } from "./color.ts"

export interface Segment {
  readonly a: Point
  readonly b: Point
}

export const WindowDesigns = [
  "rose",
  "flower",
  "sun",
  "butterfly",
  "castle",
  "fish",
  "rainbow",
  "heart",
  "star",
  "custom"
] as const
export type WindowDesign = (typeof WindowDesigns)[number]

export interface WindowSize {
  readonly width: number
  readonly height: number
}

export const centroid = (polygon: Polygon): Point => {
  const area = signedArea(polygon)
  if (Math.abs(area) < 1e-9) {
    const count = Math.max(polygon.length, 1)
    return {
      x: polygon.reduce((sum, point) => sum + point.x, 0) / count,
      y: polygon.reduce((sum, point) => sum + point.y, 0) / count
    }
  }
  let x = 0
  let y = 0
  for (let index = 0; index < polygon.length; index++) {
    const from = polygon[index]
    const to = polygon[(index + 1) % polygon.length]
    if (from !== undefined && to !== undefined) {
      const cross = from.x * to.y - to.x * from.y
      x += (from.x + to.x) * cross
      y += (from.y + to.y) * cross
    }
  }
  return { x: x / (6 * area), y: y / (6 * area) }
}

const side = (line: Segment, point: Point): number =>
  (line.b.x - line.a.x) * (point.y - line.a.y) - (line.b.y - line.a.y) * (point.x - line.a.x)

const crossing = (line: Segment, from: Point, to: Point): Point => {
  const sideFrom = side(line, from)
  const sideTo = side(line, to)
  const t = sideFrom / (sideFrom - sideTo)
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

export const splitPolygon = (polygon: Polygon, line: Segment): readonly [Polygon, Polygon] => {
  const left: Array<Point> = []
  const right: Array<Point> = []
  for (let index = 0; index < polygon.length; index++) {
    const current = polygon[index]
    const next = polygon[(index + 1) % polygon.length]
    if (current === undefined || next === undefined) {
      continue
    }
    const here = side(line, current)
    const there = side(line, next)
    if (here <= 0) {
      left.push(current)
    }
    if (here >= 0) {
      right.push(current)
    }
    if ((here < 0 && there > 0) || (here > 0 && there < 0)) {
      const point = crossing(line, current, next)
      left.push(point)
      right.push(point)
    }
  }
  return [left.length >= 3 ? left : [], right.length >= 3 ? right : []]
}

const segmentsCross = (first: Segment, second: Segment): boolean => {
  const d1 = side(first, second.a)
  const d2 = side(first, second.b)
  const d3 = side(second, first.a)
  const d4 = side(second, first.b)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

const segmentTouches = (polygon: Polygon, segment: Segment): boolean =>
  pointInPolygon(segment.a, polygon) ||
  pointInPolygon(segment.b, polygon) ||
  polygon.some((point, index) => {
    const next = polygon[(index + 1) % polygon.length]
    return next !== undefined && segmentsCross(segment, { a: point, b: next })
  })

const splitAcross = (panes: ReadonlyArray<Polygon>, line: Segment, minArea: number): Array<Polygon> =>
  panes.flatMap((pane) => {
    const [left, right] = splitPolygon(pane, line)
    return left.length > 0 && right.length > 0 && polygonArea(left) >= minArea && polygonArea(right) >= minArea
      ? [left, right]
      : [pane]
  })

export const addLeadLine = (panes: ReadonlyArray<Polygon>, segment: Segment, minArea: number): Array<Polygon> =>
  panes.flatMap((pane) => (segmentTouches(pane, segment) ? splitAcross([pane], segment, minArea) : [pane]))

export const topPaneAt = (panes: ReadonlyArray<Polygon>, point: Point): number => {
  for (let index = panes.length - 1; index >= 0; index--) {
    const pane = panes[index]
    if (pane !== undefined && pane.length > 0 && pointInPolygon(point, pane)) {
      return index
    }
  }
  return -1
}

export const carryFills = (
  before: ReadonlyArray<Polygon>,
  fills: ReadonlyArray<string | null>,
  after: ReadonlyArray<Polygon>
): Array<string | null> =>
  after.map((pane) => {
    const index = topPaneAt(before, centroid(pane))
    return index < 0 ? null : (fills[index] ?? null)
  })

export const filledCount = (fills: ReadonlyArray<string | null>): number =>
  fills.filter((value) => value !== null).length

export interface PaintedPane {
  readonly fills: Array<string | null>
  readonly complete: boolean
}

export const paintPane = (
  fills: ReadonlyArray<string | null>,
  panes: number,
  pane: number,
  glass: string
): PaintedPane | null => {
  if (pane < 0 || fills[pane] === glass) {
    return null
  }
  const next = Array.from({ length: panes }, (_, index) => (index === pane ? glass : (fills[index] ?? null)))
  return { fills: next, complete: filledCount(next) === panes && filledCount(fills) < panes }
}

export const clampToBox = (point: Point, size: WindowSize, margin: number): Point => ({
  x: clamp(point.x, -margin, size.width + margin),
  y: clamp(point.y, -margin, size.height + margin)
})

export const archPolygon = (size: WindowSize, steps = 32): Polygon => {
  const radius = size.width / 2
  const arc = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = Math.PI + (Math.PI * index) / steps
    return { x: radius + Math.cos(angle) * radius, y: radius + Math.sin(angle) * radius }
  })
  return [{ x: 0, y: size.height }, ...arc, { x: size.width, y: size.height }]
}

const ellipse = (center: Point, rx: number, ry: number, rotation = 0, steps = 28): Polygon =>
  Array.from({ length: steps }, (_, index) => {
    const angle = (2 * Math.PI * index) / steps
    const x = Math.cos(angle) * rx
    const y = Math.sin(angle) * ry
    return {
      x: center.x + x * Math.cos(rotation) - y * Math.sin(rotation),
      y: center.y + x * Math.sin(rotation) + y * Math.cos(rotation)
    }
  })

export const circle = (center: Point, radius: number, steps = 28): Polygon => ellipse(center, radius, radius, 0, steps)

const ringSector = (center: Point, inner: number, outer: number, from: number, to: number, steps = 8): Polygon => {
  const angles = Array.from({ length: steps + 1 }, (_, index) => from + ((to - from) * index) / steps)
  return [
    ...angles.map((angle) => ({ x: center.x + Math.cos(angle) * outer, y: center.y + Math.sin(angle) * outer })),
    ...angles
      .slice()
      .reverse()
      .map((angle) => ({ x: center.x + Math.cos(angle) * inner, y: center.y + Math.sin(angle) * inner }))
  ]
}

export const rect = (x: number, y: number, width: number, height: number): Polygon => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height }
]

const throughAngle = (center: Point, angle: number): Segment => ({
  a: center,
  b: { x: center.x + Math.cos(angle), y: center.y + Math.sin(angle) }
})

const horizontal = (y: number): Segment => ({ a: { x: 0, y }, b: { x: 1, y } })
const vertical = (x: number): Segment => ({ a: { x, y: 0 }, b: { x, y: 1 } })
const diagonal = (offset: number, rising: boolean): Segment =>
  rising
    ? { a: { x: offset, y: 0 }, b: { x: offset + 1, y: -1 } }
    : { a: { x: offset, y: 0 }, b: { x: offset + 1, y: 1 } }

const background = (size: WindowSize, lines: ReadonlyArray<Segment>, minArea: number): Array<Polygon> =>
  lines.reduce<Array<Polygon>>((panes, line) => splitAcross(panes, line, minArea), [archPolygon(size)])

const spokes = (center: Point, count: number, offset = 0): Array<Segment> =>
  Array.from({ length: count }, (_, index) => throughAngle(center, offset + (Math.PI * index) / count))

const designPanes = (design: WindowDesign, size: WindowSize): Array<Polygon> => {
  const w = size.width / 440
  const at = (x: number, y: number): Point => ({ x: x * w, y: y * w })
  const minArea = 60 * w * w
  switch (design) {
    case "rose": {
      const middle = at(220, 220)
      return [
        ...background(size, [...spokes(middle, 4), horizontal(430 * w)], minArea),
        circle(at(110, 505), 42 * w),
        circle(at(330, 505), 42 * w),
        ...Array.from({ length: 12 }, (_, index) =>
          ringSector(middle, 125 * w, 192 * w, (Math.PI * index) / 6, (Math.PI * (index + 1)) / 6)
        ),
        ...Array.from({ length: 8 }, (_, index) =>
          ringSector(middle, 58 * w, 125 * w, (Math.PI * index) / 4 + 0.05, (Math.PI * (index + 1)) / 4 - 0.05)
        ),
        circle(middle, 58 * w)
      ]
    }
    case "flower": {
      const middle = at(220, 250)
      return [
        ...background(size, [vertical(147 * w), vertical(293 * w), horizontal(250 * w), horizontal(420 * w)], minArea),
        rect(211 * w, 300 * w, 18 * w, 290 * w),
        ellipse(at(165, 450), 56 * w, 22 * w, -0.5),
        ellipse(at(275, 490), 56 * w, 22 * w, 0.5),
        ...Array.from({ length: 6 }, (_, index) => {
          const angle = (Math.PI * index) / 3 - Math.PI / 2
          return ellipse(
            { x: middle.x + Math.cos(angle) * 62 * w, y: middle.y + Math.sin(angle) * 62 * w },
            44 * w,
            27 * w,
            angle
          )
        }),
        circle(middle, 34 * w)
      ]
    }
    case "sun": {
      const middle = at(220, 290)
      return [
        ...background(size, spokes(middle, 8, Math.PI / 16), minArea),
        ...Array.from({ length: 12 }, (_, index) => {
          const angle = (Math.PI * index) / 6
          const spread = 0.17
          return [
            { x: middle.x + Math.cos(angle - spread) * 96 * w, y: middle.y + Math.sin(angle - spread) * 96 * w },
            { x: middle.x + Math.cos(angle) * 160 * w, y: middle.y + Math.sin(angle) * 160 * w },
            { x: middle.x + Math.cos(angle + spread) * 96 * w, y: middle.y + Math.sin(angle + spread) * 96 * w }
          ]
        }),
        circle(middle, 100 * w, 36),
        circle(middle, 60 * w)
      ]
    }
    case "butterfly":
      return [
        ...background(
          size,
          [-200, 0, 200]
            .map((offset) => diagonal(offset * w, false))
            .concat([240, 440, 640].map((offset) => diagonal(offset * w, true))),
          minArea
        ),
        ellipse(at(135, 255), 98 * w, 74 * w, -0.45),
        ellipse(at(305, 255), 98 * w, 74 * w, 0.45),
        ellipse(at(150, 405), 74 * w, 58 * w, 0.4),
        ellipse(at(290, 405), 74 * w, 58 * w, -0.4),
        circle(at(122, 246), 28 * w),
        circle(at(318, 246), 28 * w),
        circle(at(150, 410), 20 * w),
        circle(at(290, 410), 20 * w),
        rect(196 * w, 120 * w, 8 * w, 80 * w),
        rect(236 * w, 120 * w, 8 * w, 80 * w),
        ellipse(at(220, 330), 18 * w, 130 * w),
        circle(at(220, 192), 24 * w)
      ]
    case "castle":
      return [
        ...background(size, [horizontal(190 * w), horizontal(330 * w), vertical(220 * w)], minArea),
        ellipse(at(220, 640), 330 * w, 120 * w),
        [at(70, 250), at(115, 160), at(160, 250)],
        [at(280, 250), at(325, 160), at(370, 250)],
        [at(115, 160), at(150, 172), at(115, 184)],
        [at(325, 160), at(360, 172), at(325, 184)],
        rect(80 * w, 250 * w, 70 * w, 300 * w),
        rect(290 * w, 250 * w, 70 * w, 300 * w),
        rect(150 * w, 340 * w, 140 * w, 210 * w),
        ...[150, 190, 230, 270].map((x) => rect(x * w, 312 * w, 20 * w, 28 * w)),
        [
          at(190, 550),
          at(190, 470),
          ...ringSector(at(220, 470), 0, 30 * w, Math.PI, 2 * Math.PI, 8).slice(0, 9),
          at(250, 550)
        ],
        circle(at(115, 310), 16 * w),
        circle(at(325, 310), 16 * w),
        circle(at(220, 400), 18 * w)
      ]
    case "fish":
      return [
        ...background(
          size,
          [horizontal(150 * w), horizontal(300 * w), horizontal(460 * w), diagonal(260 * w, true)],
          minArea
        ),
        [at(300, 340), at(405, 260), at(380, 340), at(405, 420)],
        [at(150, 290), at(230, 215), at(270, 290)],
        [at(170, 385), at(225, 445), at(250, 385)],
        ellipse(at(195, 340), 125 * w, 78 * w),
        ringSector(at(245, 340), 0, 70 * w, -Math.PI / 2, Math.PI / 2, 10),
        circle(at(130, 322), 18 * w),
        circle(at(126, 322), 8 * w),
        circle(at(95, 190), 20 * w),
        circle(at(135, 135), 14 * w),
        circle(at(100, 95), 10 * w),
        [at(40, 580), at(60, 470), at(85, 400), at(95, 480), at(80, 580)],
        [at(350, 580), at(370, 500), at(400, 450), at(405, 520), at(390, 580)]
      ]
    case "rainbow": {
      const middle = at(220, 470)
      const radii = [205, 172, 139, 106, 73]
      return [
        ...background(size, [horizontal(470 * w), vertical(110 * w), vertical(330 * w)], minArea),
        ...radii.map((outer) => ringSector(middle, (outer - 33) * w, outer * w, Math.PI, 2 * Math.PI, 18)),
        circle(at(70, 165), 34 * w),
        circle(at(50, 470), 34 * w),
        circle(at(90, 470), 40 * w),
        circle(at(350, 470), 40 * w),
        circle(at(390, 470), 34 * w),
        circle(at(220, 540), 30 * w)
      ]
    }
    case "heart":
      return [
        ...background(
          size,
          [0, 110, 220, 330]
            .map((offset) => diagonal(offset * w, false))
            .concat([220, 330, 440, 550, 660].map((offset) => diagonal(offset * w, true))),
          minArea
        ),
        heartPolygon(at(220, 350), 150 * w),
        heartPolygon(at(220, 345), 80 * w),
        heartPolygon(at(110, 170), 38 * w),
        heartPolygon(at(330, 170), 38 * w)
      ]
    case "star": {
      const middle = at(220, 300)
      const outer = starPolygon(middle, 170 * w, 72 * w)
      return [
        ...background(size, spokes(middle, 5, -Math.PI / 2), minArea),
        ...outer.map((point, index) => [middle, point, outer[(index + 1) % outer.length] ?? point]),
        circle(at(90, 140), 18 * w),
        circle(at(350, 140), 18 * w),
        circle(at(80, 520), 14 * w),
        circle(at(360, 520), 14 * w)
      ]
    }
    case "custom":
      return [archPolygon(size)]
  }
}

export const windowPanes = (
  design: WindowDesign,
  size: WindowSize,
  segments: ReadonlyArray<Segment> = []
): Array<Polygon> => {
  const minArea = 0.004 * size.width * size.height
  return segments.reduce<Array<Polygon>>(
    (panes, segment) => addLeadLine(panes, segment, minArea),
    designPanes(design, size)
  )
}

export const segmentLength = (segment: Segment): number =>
  Math.hypot(segment.b.x - segment.a.x, segment.b.y - segment.a.y)

export interface SkyPath {
  readonly left: number
  readonly right: number
  readonly low: number
  readonly high: number
}

export const sunPoint = (t: number, path: SkyPath): Point => ({
  x: path.left + (path.right - path.left) * t,
  y: path.low - (path.low - path.high) * Math.sin(Math.PI * t)
})

export const sunAlong = (x: number, path: SkyPath): number => clamp((x - path.left) / (path.right - path.left), 0, 1)

export interface LightSetup {
  readonly floorY: number
  readonly centerX: number
  readonly minElevation: number
  readonly maxElevation: number
  readonly depth: number
  readonly falloff: number
  readonly spread: number
  readonly shear: number
}

export const sunElevation = (t: number, setup: LightSetup): number =>
  setup.minElevation + (setup.maxElevation - setup.minElevation) * Math.sin(Math.PI * clamp(t, 0, 1))

export const projectLight = (point: Point, t: number, setup: LightSetup): Point => {
  const height = Math.max(0, setup.floorY - point.y)
  const reach = height / Math.tan(sunElevation(t, setup))
  const near = reach / (reach + setup.falloff)
  return {
    x: setup.centerX + (point.x - setup.centerX) * (1 + near * setup.spread) - (t - 0.5) * 2 * near * setup.shear,
    y: setup.floorY + near * setup.depth
  }
}

export const lightPatch = (polygon: Polygon, t: number, setup: LightSetup): Polygon =>
  polygon.map((point) => projectLight(point, t, setup))

interface Hsl {
  readonly h: number
  readonly s: number
  readonly l: number
}

const toHsl = (hex: string): Hsl => {
  const rgb = hexToRgb(hex)
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) {
    return { h: 0, s: 0, l }
  }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h / 6, s, l }
}

const channel = (p: number, q: number, t: number): number => {
  const k = t < 0 ? t + 1 : t > 1 ? t - 1 : t
  return k < 1 / 6 ? p + (q - p) * 6 * k : k < 1 / 2 ? q : k < 2 / 3 ? p + (q - p) * (2 / 3 - k) * 6 : p
}

const toHex = ({ h, s, l }: Hsl): string => {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const [r, g, b] = s === 0 ? [l, l, l] : [channel(p, q, h + 1 / 3), channel(p, q, h), channel(p, q, h - 1 / 3)]
  return rgbToHex({ r: r * 255, g: g * 255, b: b * 255 })
}

export const lightness = (hex: string): number => toHsl(hex).l

export const saturation = (hex: string): number => toHsl(hex).s

export const jewelTone = (hex: string): string => {
  const { h, s, l } = toHsl(hex)
  return toHex({ h, s: s < 0.05 ? s : Math.min(1, s * 1.1 + 0.12), l: clamp(l * 0.82, 0.3, l) })
}
