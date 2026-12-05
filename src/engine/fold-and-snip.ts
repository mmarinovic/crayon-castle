import { circle } from "./stained-glass.ts"
import { heartPolygon, pointInPolygon, starPolygon, clamp } from "./geometry.ts"
import type { Point, Polygon } from "./geometry.ts"

export type { Point, Polygon }
export { pointInPolygon }

export const Folds = ["half", "quarter", "snowflake", "accordion"] as const
export type Fold = (typeof Folds)[number]

export const PunchShapes = ["circle", "heart", "star", "triangle"] as const
export type PunchShape = (typeof PunchShapes)[number]

export interface Cut {
  readonly rings: ReadonlyArray<Polygon>
}

export interface Line {
  readonly a: Point
  readonly b: Point
}

export interface Matrix {
  readonly a: number
  readonly b: number
  readonly c: number
  readonly d: number
  readonly e: number
  readonly f: number
}

interface FoldCopy {
  readonly parent: number | null
  readonly axis: Line | null
  readonly step: number
}

export interface FoldSpec {
  readonly fold: Fold
  readonly sheet: Polygon
  readonly wedge: Polygon
  readonly creases: ReadonlyArray<Line>
  readonly foldEdges: ReadonlyArray<Line>
  readonly copies: ReadonlyArray<FoldCopy>
  readonly steps: number
}

export interface Box {
  readonly x: number
  readonly y: number
  readonly size: number
}

const center: Point = { x: 0.5, y: 0.5 }
const stripTop = 0.3
const stripHeight = 0.4
const panels = 4
const panel = 1 / panels
const sector = Math.PI / 3
const sectorStart = (4 * Math.PI) / 3

const square = (x: number, y: number, width: number, height: number): Polygon => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height }
]

const ray = (angle: number, length = 0.5): Point => ({
  x: center.x + Math.cos(angle) * length,
  y: center.y + Math.sin(angle) * length
})

const roundSheet = (steps: number): Polygon =>
  Array.from({ length: steps }, (_, index) => ray((2 * Math.PI * index) / steps))

const snowWedge = (steps: number): Polygon => [
  center,
  ...Array.from({ length: steps + 1 }, (_, index) => ray(sectorStart + (sector * index) / steps))
]

const vertical = (x: number, from = 0, to = 1): Line => ({ a: { x, y: from }, b: { x, y: to } })
const horizontal = (y: number, from = 0, to = 1): Line => ({ a: { x: from, y }, b: { x: to, y } })

export const foldSpec = (fold: Fold): FoldSpec => {
  switch (fold) {
    case "half":
      return {
        fold,
        sheet: square(0, 0, 1, 1),
        wedge: square(0, 0, 0.5, 1),
        creases: [vertical(0.5)],
        foldEdges: [vertical(0.5)],
        copies: [
          { parent: null, axis: null, step: 0 },
          { parent: 0, axis: vertical(0.5), step: 0 }
        ],
        steps: 1
      }
    case "quarter":
      return {
        fold,
        sheet: square(0, 0, 1, 1),
        wedge: square(0, 0, 0.5, 0.5),
        creases: [vertical(0.5), horizontal(0.5)],
        foldEdges: [vertical(0.5, 0, 0.5), horizontal(0.5, 0, 0.5)],
        copies: [
          { parent: null, axis: null, step: 0 },
          { parent: 0, axis: horizontal(0.5), step: 0 },
          { parent: 0, axis: vertical(0.5), step: 1 },
          { parent: 1, axis: vertical(0.5), step: 1 }
        ],
        steps: 2
      }
    case "snowflake": {
      const left = { a: center, b: ray(sectorStart) }
      const right = { a: center, b: ray(sectorStart + sector) }
      return {
        fold,
        sheet: roundSheet(72),
        wedge: snowWedge(16),
        creases: [0, 1, 2].map((index) => ({ a: ray(index * sector), b: ray(index * sector + Math.PI) })),
        foldEdges: [left, right],
        copies: [
          { parent: null, axis: null, step: 0 },
          { parent: 0, axis: left, step: 0 },
          { parent: 0, axis: right, step: 0 },
          { parent: 0, axis: horizontal(0.5), step: 1 },
          { parent: 1, axis: horizontal(0.5), step: 1 },
          { parent: 2, axis: horizontal(0.5), step: 1 }
        ],
        steps: 2
      }
    }
    case "accordion":
      return {
        fold,
        sheet: square(0, stripTop, 1, stripHeight),
        wedge: square(0, stripTop, panel, stripHeight),
        creases: [1, 2, 3].map((index) => vertical(index * panel, stripTop, stripTop + stripHeight)),
        foldEdges: [vertical(0, stripTop, stripTop + stripHeight), vertical(panel, stripTop, stripTop + stripHeight)],
        copies: [
          { parent: null, axis: null, step: 0 },
          { parent: 0, axis: vertical(panel), step: 0 },
          { parent: 1, axis: vertical(2 * panel), step: 1 },
          { parent: 2, axis: vertical(3 * panel), step: 2 }
        ],
        steps: 3
      }
  }
}

const inSheet = (fold: Fold, point: Point): boolean => {
  switch (fold) {
    case "half":
    case "quarter":
      return point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
    case "snowflake":
      return Math.hypot(point.x - center.x, point.y - center.y) <= 0.5
    case "accordion":
      return point.x >= 0 && point.x <= 1 && point.y >= stripTop && point.y <= stripTop + stripHeight
  }
}

const wrap = (angle: number): number => {
  const turn = 2 * Math.PI
  return ((angle % turn) + turn) % turn
}

export const foldPoint = (fold: Fold, point: Point): Point => {
  switch (fold) {
    case "half":
      return point.x > 0.5 ? { x: 1 - point.x, y: point.y } : point
    case "quarter":
      return { x: point.x > 0.5 ? 1 - point.x : point.x, y: point.y > 0.5 ? 1 - point.y : point.y }
    case "snowflake": {
      const dx = point.x - center.x
      const dy = point.y - center.y
      const radius = Math.hypot(dx, dy)
      const relative = wrap(Math.atan2(dy, dx) - sectorStart)
      const index = Math.min(5, Math.floor(relative / sector))
      const local = relative - index * sector
      return ray(sectorStart + (index % 2 === 1 ? sector - local : local), radius)
    }
    case "accordion": {
      const index = clamp(Math.floor(point.x / panel), 0, panels - 1)
      const local = point.x - index * panel
      return { x: index % 2 === 1 ? panel - local : local, y: point.y }
    }
  }
}

export const insideCut = (cut: Cut, point: Point): boolean =>
  cut.rings.reduce((inside, ring) => (pointInPolygon(point, ring) ? !inside : inside), false)

export const isPaper = (fold: Fold, cuts: ReadonlyArray<Cut>, point: Point): boolean => {
  if (!inSheet(fold, point)) {
    return false
  }
  const folded = foldPoint(fold, point)
  return !cuts.some((cut) => insideCut(cut, folded))
}

const Identity: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

export const compose = (outer: Matrix, inner: Matrix): Matrix => ({
  a: outer.a * inner.a + outer.c * inner.b,
  b: outer.b * inner.a + outer.d * inner.b,
  c: outer.a * inner.c + outer.c * inner.d,
  d: outer.b * inner.c + outer.d * inner.d,
  e: outer.a * inner.e + outer.c * inner.f + outer.e,
  f: outer.b * inner.e + outer.d * inner.f + outer.f
})

export const applyMatrix = (matrix: Matrix, point: Point): Point => ({
  x: matrix.a * point.x + matrix.c * point.y + matrix.e,
  y: matrix.b * point.x + matrix.d * point.y + matrix.f
})

const flipAbout = (axis: Line, turn: number): Matrix => {
  const length = Math.hypot(axis.b.x - axis.a.x, axis.b.y - axis.a.y) || 1
  const ux = (axis.b.x - axis.a.x) / length
  const uy = (axis.b.y - axis.a.y) / length
  const nx = -uy
  const ny = ux
  const k = Math.cos(turn)
  const a = ux * ux + k * nx * nx
  const b = ux * uy + k * nx * ny
  const d = uy * uy + k * ny * ny
  return { a, b, c: b, d, e: axis.a.x - (a * axis.a.x + b * axis.a.y), f: axis.a.y - (b * axis.a.x + d * axis.a.y) }
}

export const reflectAcross = (axis: Line): Matrix => flipAbout(axis, Math.PI)

export interface CopyFrame {
  readonly matrix: Matrix
  readonly visible: boolean
  readonly back: boolean
  readonly lift: number
  readonly step: number
}

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export const unfoldFrames = (spec: FoldSpec, progress: number): Array<CopyFrame> => {
  const frames: Array<CopyFrame> = []
  for (const copy of spec.copies) {
    const parent = copy.parent === null ? undefined : frames[copy.parent]
    if (parent === undefined || copy.axis === null) {
      frames.push({ matrix: Identity, visible: true, back: false, lift: 0, step: -1 })
      continue
    }
    const local = clamp(progress * spec.steps - copy.step, 0, 1)
    const turn = Math.PI * ease(local)
    frames.push({
      matrix: compose(flipAbout(copy.axis, turn), parent.matrix),
      visible: parent.visible && local > 0,
      back: local > 0 && local < 1 && Math.cos(turn) < 0 ? !parent.back : parent.back,
      lift: Math.sin(turn),
      step: copy.step
    })
  }
  return frames
}

export const copyMatrices = (spec: FoldSpec): Array<Matrix> => unfoldFrames(spec, 1).map((frame) => frame.matrix)

interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

const bounds = (polygon: Polygon): Bounds => {
  const xs = polygon.map((point) => point.x)
  const ys = polygon.map((point) => point.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

export const squareBox = (polygon: Polygon, padding: number): Box => {
  const box = bounds(polygon)
  const size = Math.max(box.width, box.height) * (1 + padding * 2)
  return { x: box.x + box.width / 2 - size / 2, y: box.y + box.height / 2 - size / 2, size }
}

const lerpBox = (from: Box, to: Box, t: number): Box => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
  size: from.size + (to.size - from.size) * t
})

const distance = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y)

interface EdgeSpot {
  readonly edge: number
  readonly t: number
  readonly point: Point
  readonly distance: number
}

const nearestEdge = (polygon: Polygon, point: Point): EdgeSpot => {
  let best: EdgeSpot = { edge: 0, t: 0, point: polygon[0] ?? point, distance: Number.POSITIVE_INFINITY }
  polygon.forEach((from, edge) => {
    const to = polygon[(edge + 1) % polygon.length] ?? from
    const dx = to.x - from.x
    const dy = to.y - from.y
    const lengthSquared = dx * dx + dy * dy
    const t = lengthSquared === 0 ? 0 : clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared, 0, 1)
    const spot = { x: from.x + dx * t, y: from.y + dy * t }
    const gap = distance(spot, point)
    if (gap < best.distance) {
      best = { edge, t, point: spot, distance: gap }
    }
  })
  return best
}

const walk = (polygon: Polygon, from: EdgeSpot, to: EdgeSpot, forward: boolean): Array<Point> => {
  const count = polygon.length
  const points: Array<Point> = []
  if (forward) {
    if (from.edge === to.edge && from.t <= to.t) {
      return points
    }
    let index = (from.edge + 1) % count
    for (let guard = 0; guard < count; guard++) {
      const vertex = polygon[index]
      if (vertex !== undefined) {
        points.push(vertex)
      }
      if (index === to.edge) {
        break
      }
      index = (index + 1) % count
    }
    return points
  }
  if (from.edge === to.edge && to.t <= from.t) {
    return points
  }
  let index = from.edge
  for (let guard = 0; guard < count; guard++) {
    const vertex = polygon[index]
    if (vertex !== undefined) {
      points.push(vertex)
    }
    const next = (index - 1 + count) % count
    if (index === (to.edge + 1) % count) {
      break
    }
    index = next
  }
  return points
}

const grid = (polygon: Polygon, samples: number): Array<Point> => {
  const box = bounds(polygon)
  const points: Array<Point> = []
  for (let row = 0; row < samples; row++) {
    for (let column = 0; column < samples; column++) {
      const point = {
        x: box.x + ((column + 0.5) / samples) * box.width,
        y: box.y + ((row + 0.5) / samples) * box.height
      }
      if (pointInPolygon(point, polygon)) {
        points.push(point)
      }
    }
  }
  return points
}

export const simplifyStroke = (stroke: ReadonlyArray<Point>, minGap: number): Array<Point> => {
  const kept: Array<Point> = []
  stroke.forEach((point, index) => {
    const last = kept.at(-1)
    if (last === undefined || distance(last, point) >= minGap || index === stroke.length - 1) {
      kept.push(point)
    }
  })
  return kept
}

export interface StrokeRules {
  readonly closeGap: number
  readonly edgeGap: number
  readonly samples: number
}

export const strokeToCut = (wedge: Polygon, stroke: ReadonlyArray<Point>, rules: StrokeRules): Cut | null => {
  const first = stroke[0]
  const last = stroke.at(-1)
  if (first === undefined || last === undefined || stroke.length < 3) {
    return null
  }
  const travelled = stroke.reduce(
    (sum, point, index) => sum + (index === 0 ? 0 : distance(stroke[index - 1] ?? point, point)),
    0
  )
  if (distance(first, last) <= rules.closeGap && travelled > rules.closeGap * 4) {
    return { rings: [stroke] }
  }
  const atEdge = (point: Point) => !pointInPolygon(point, wedge) || nearestEdge(wedge, point).distance <= rules.edgeGap
  if (!atEdge(first) || !atEdge(last) || travelled < rules.edgeGap * 2) {
    return null
  }
  const start = nearestEdge(wedge, first)
  const end = nearestEdge(wedge, last)
  const candidates = [true, false].map((forward) => [
    ...stroke,
    end.point,
    ...walk(wedge, end, start, forward),
    start.point
  ])
  const samples = grid(wedge, rules.samples)
  const scored = candidates
    .flatMap((ring) => {
      const hits = samples.filter((point) => pointInPolygon(point, ring)).length
      return hits > 0 ? [{ ring, hits }] : []
    })
    .slice()
    .sort((one, other) => one.hits - other.hits)
  const best = scored[0]
  return best === undefined ? null : { rings: [best.ring] }
}

export const punchCut = (shape: PunchShape, at: Point, size: number): Cut => {
  switch (shape) {
    case "circle":
      return { rings: [circle(at, size * 0.5, 32)] }
    case "heart":
      return { rings: [heartPolygon(at, size * 0.55)] }
    case "star":
      return { rings: [starPolygon(at, size * 0.6, size * 0.26)] }
    case "triangle":
      return {
        rings: [
          [
            { x: at.x, y: at.y - size * 0.55 },
            { x: at.x + size * 0.52, y: at.y + size * 0.38 },
            { x: at.x - size * 0.52, y: at.y + size * 0.38 }
          ]
        ]
      }
  }
}

const dollOutline = (): Polygon => {
  const head = { x: 0.125, y: 0.37 }
  const radius = 0.042
  const rise = Math.sqrt(radius * radius - 0.012 * 0.012)
  const from = Math.atan2(rise, 0.012)
  const to = Math.atan2(rise, -0.012) - 2 * Math.PI
  const arc = Array.from({ length: 21 }, (_, index) => {
    const angle = from + ((to - from) * index) / 20
    return { x: head.x + Math.cos(angle) * radius, y: head.y + Math.sin(angle) * radius }
  })
  return [
    ...arc,
    { x: 0.113, y: 0.43 },
    { x: -0.03, y: 0.43 },
    { x: -0.03, y: 0.462 },
    { x: 0.092, y: 0.462 },
    { x: 0.055, y: 0.585 },
    { x: 0.094, y: 0.585 },
    { x: 0.094, y: 0.66 },
    { x: 0.078, y: 0.676 },
    { x: 0.116, y: 0.676 },
    { x: 0.116, y: 0.585 },
    { x: 0.134, y: 0.585 },
    { x: 0.134, y: 0.676 },
    { x: 0.172, y: 0.676 },
    { x: 0.156, y: 0.66 },
    { x: 0.156, y: 0.585 },
    { x: 0.195, y: 0.585 },
    { x: 0.158, y: 0.462 },
    { x: 0.28, y: 0.462 },
    { x: 0.28, y: 0.43 },
    { x: 0.137, y: 0.43 }
  ]
}

export const dollCut = (): Cut => ({
  rings: [square(-0.1, stripTop - 0.1, panel + 0.2, stripHeight + 0.2), dollOutline()]
})

export const remainingShare = (spec: FoldSpec, cuts: ReadonlyArray<Cut>, samples: number): number => {
  const points = grid(spec.wedge, samples)
  if (points.length === 0) {
    return 0
  }
  const kept = points.filter((point) => !cuts.some((cut) => insideCut(cut, point))).length
  return kept / points.length
}

export interface CutRules {
  readonly samples: number
  readonly minPaper: number
  readonly minBite: number
}

export type CutVerdict = "cut" | "keep" | "missed"

export const judgeCut = (spec: FoldSpec, cuts: ReadonlyArray<Cut>, cut: Cut, rules: CutRules): CutVerdict => {
  const before = remainingShare(spec, cuts, rules.samples)
  const after = remainingShare(spec, [...cuts, cut], rules.samples)
  return after < rules.minPaper ? "keep" : after > before - rules.minBite ? "missed" : "cut"
}

export type FoldMotion = "folding" | "unfolding" | "open" | "folded"

export interface FoldScene {
  readonly frames: Array<CopyFrame>
  readonly box: Box
}

const smooth = (t: number): number => t * t * (3 - 2 * t)

export const foldScene = (
  spec: FoldSpec,
  boxes: { readonly open: Box; readonly folded: Box },
  motion: FoldMotion,
  anim: number,
  zoomShare: number
): FoldScene => {
  const { open, folded } = boxes
  switch (motion) {
    case "folding":
      return anim < 1 - zoomShare
        ? { frames: unfoldFrames(spec, 1 - anim / (1 - zoomShare)), box: open }
        : { frames: unfoldFrames(spec, 0), box: lerpBox(open, folded, smooth((anim - (1 - zoomShare)) / zoomShare)) }
    case "unfolding":
      return anim < zoomShare
        ? { frames: unfoldFrames(spec, 0), box: lerpBox(folded, open, smooth(anim / zoomShare)) }
        : { frames: unfoldFrames(spec, (anim - zoomShare) / (1 - zoomShare)), box: open }
    case "open":
      return { frames: unfoldFrames(spec, 1), box: open }
    case "folded":
      return { frames: unfoldFrames(spec, 0), box: folded }
  }
}

export const advanceAnim = (anim: number, delta: number, length: number, maxStep: number): number =>
  Math.min(1, anim + Math.min(delta, maxStep) / length)

export const paperMask = (fold: Fold, cuts: ReadonlyArray<Cut>, size: number): Uint8Array => {
  const mask = new Uint8Array(size * size)
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      mask[row * size + column] = isPaper(fold, cuts, { x: (column + 0.5) / size, y: (row + 0.5) / size }) ? 1 : 0
    }
  }
  return mask
}

export const matrixAttribute = (matrix: Matrix): string =>
  `matrix(${[matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].map((value) => value.toFixed(6)).join(" ")})`

export const pathOf = (rings: ReadonlyArray<Polygon>): string =>
  rings
    .flatMap((ring) =>
      ring.length > 1 ? [`M${ring.map((point) => `${point.x.toFixed(5)} ${point.y.toFixed(5)}`).join("L")}Z`] : []
    )
    .join("")
