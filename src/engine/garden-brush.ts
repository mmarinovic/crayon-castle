import { seededRandom } from "./random.ts"
import type { Point } from "./geometry.ts"
import { pathLength, clamp } from "./geometry.ts"

export type { Point }

export const GardenTools = ["seeds", "vine", "grass", "flower", "rain", "sunshine"] as const
export type GardenTool = (typeof GardenTools)[number]

export const FlowerShapes = ["daisy", "tulip", "rose", "star", "poppy"] as const
export type FlowerShape = (typeof FlowerShapes)[number]

const SurpriseKinds = ["ladybug", "butterfly", "bee"] as const
type SurpriseKind = (typeof SurpriseKinds)[number]

export interface Shoot {
  readonly points: ReadonlyArray<Point>
  readonly start: number
  readonly end: number
  readonly width: number
  readonly stretch: boolean
}

export interface Leaf {
  readonly at: Point
  readonly angle: number
  readonly size: number
  readonly start: number
}

export interface Bloom {
  readonly at: Point
  readonly base: Point
  readonly shape: FlowerShape
  readonly size: number
  readonly petals: number
  readonly turn: number
  readonly start: number
}

interface Blade {
  readonly base: Point
  readonly tip: Point
  readonly bend: Point
  readonly width: number
  readonly shade: number
  readonly start: number
}

export interface PlantPlan {
  readonly shoots: ReadonlyArray<Shoot>
  readonly leaves: ReadonlyArray<Leaf>
  readonly blooms: ReadonlyArray<Bloom>
  readonly blades: ReadonlyArray<Blade>
  readonly anchors: ReadonlyArray<Point>
}

export interface Petal {
  readonly angle: number
  readonly distance: number
  readonly length: number
  readonly width: number
  readonly ring: number
}

export interface Surprise {
  readonly kind: SurpriseKind
  readonly home: Point
  readonly seed: number
}

const EmptyPlan: PlantPlan = { shoots: [], leaves: [], blooms: [], blades: [], anchors: [] }

const lerp = (from: number, to: number, share: number) => from + (to - from) * share

const between = (random: () => number, low: number, high: number) => lerp(low, high, random())

export const stage = (progress: number, start: number, end: number): number =>
  end <= start ? (progress >= start ? 1 : 0) : clamp((progress - start) / (end - start), 0, 1)

export const easeOutBack = (value: number): number => {
  const overshoot = 1.70158
  const shifted = clamp(value, 0, 1) - 1
  return 1 + (overshoot + 1) * shifted * shifted * shifted + overshoot * shifted * shifted
}

export const resample = (points: ReadonlyArray<Point>, spacing: number): Array<Point> => {
  const first = points[0]
  if (first === undefined) {
    return []
  }
  const result: Array<Point> = [first]
  let carried = 0
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]
    const to = points[index]
    if (!from || !to) {
      continue
    }
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    let along = spacing - carried
    while (along <= length) {
      const share = along / length
      result.push({ x: lerp(from.x, to.x, share), y: lerp(from.y, to.y, share) })
      along += spacing
    }
    carried = length - (along - spacing)
  }
  const last = points.at(-1)
  const tail = result.at(-1)
  if (last && tail && Math.hypot(last.x - tail.x, last.y - tail.y) > spacing * 0.25) {
    result.push(last)
  }
  return result
}

export const spreadAlong = (points: ReadonlyArray<Point>, spacing: number, most: number): Array<Point> => {
  const spots = resample(points, spacing)
  if (spots.length <= most || most < 2) {
    return spots
  }
  return resample(points, pathLength(points) / (most - 1)).slice(0, most)
}

const smooth = (points: ReadonlyArray<Point>, passes: number): Array<Point> => {
  let current = [...points]
  for (let pass = 0; pass < passes; pass++) {
    current = current.map((point, index) => {
      const before = current[index - 1]
      const after = current[index + 1]
      return before && after
        ? { x: (before.x + point.x * 2 + after.x) / 4, y: (before.y + point.y * 2 + after.y) / 4 }
        : point
    })
  }
  return current
}

export const partialPath = (points: ReadonlyArray<Point>, share: number): Array<Point> => {
  if (share >= 1) {
    return [...points]
  }
  if (share <= 0 || points.length === 0) {
    return []
  }
  const target = pathLength(points) * share
  const result: Array<Point> = []
  let walked = 0
  for (let index = 0; index < points.length; index++) {
    const point = points[index]
    const previous = points[index - 1]
    if (!point) {
      continue
    }
    if (!previous) {
      result.push(point)
      continue
    }
    const length = Math.hypot(point.x - previous.x, point.y - previous.y)
    if (walked + length >= target) {
      const rest = length === 0 ? 0 : (target - walked) / length
      result.push({ x: lerp(previous.x, point.x, rest), y: lerp(previous.y, point.y, rest) })
      return result
    }
    walked += length
    result.push(point)
  }
  return result
}

export const growAround = (point: Point, base: Point, scale: number): Point => ({
  x: base.x + (point.x - base.x) * scale,
  y: base.y + (point.y - base.y) * scale
})

const curve = (from: Point, angle: number, length: number, bend: number, steps: number): Array<Point> =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps
    const turn = angle + bend * share
    const reach = length * share
    return {
      x: from.x + Math.cos(angle) * reach + Math.cos(turn + Math.PI / 2) * bend * reach * 0.25,
      y: from.y + Math.sin(angle) * reach + Math.sin(turn + Math.PI / 2) * bend * reach * 0.25
    }
  })

const directionAt = (points: ReadonlyArray<Point>, index: number): number => {
  const before = points[Math.max(0, index - 1)] ?? points[index]
  const after = points[Math.min(points.length - 1, index + 1)] ?? points[index]
  return before && after ? Math.atan2(after.y - before.y, after.x - before.x) : 0
}

const upward = (random: () => number, spread: number) => -Math.PI / 2 + between(random, -spread, spread)

const pickShape = (random: () => number): FlowerShape =>
  FlowerShapes[Math.floor(random() * FlowerShapes.length)] ?? "daisy"

const petalCount = (shape: FlowerShape, random: () => number): number =>
  shape === "daisy"
    ? 10 + Math.floor(random() * 4)
    : shape === "star"
      ? 5
      : shape === "tulip"
        ? 3
        : shape === "poppy"
          ? 5
          : 5 + Math.floor(random() * 2)

const bloomAt = (
  at: Point,
  base: Point,
  shape: FlowerShape,
  size: number,
  start: number,
  random: () => number
): Bloom => ({
  at,
  base,
  shape,
  size,
  petals: petalCount(shape, random),
  turn: random() * Math.PI * 2,
  start
})

const sprout = (from: Point, unit: number, random: () => number, shape: FlowerShape, scale: number): PlantPlan => {
  const height = between(random, 90, 140) * unit * scale
  const stem = curve(from, upward(random, 0.25), height, between(random, -0.5, 0.5), 12)
  const top = stem.at(-1) ?? from
  const leafAt = (share: number) => stem[Math.round(share * (stem.length - 1))] ?? from
  return {
    shoots: [{ points: stem, start: 0, end: 0.45, width: 7 * unit, stretch: true }],
    leaves: [
      { at: leafAt(0.35), angle: -Math.PI / 2 - 0.9, size: 26 * unit * scale, start: 0.3 },
      { at: leafAt(0.55), angle: -Math.PI / 2 + 0.9, size: 22 * unit * scale, start: 0.38 }
    ],
    blooms: [bloomAt(top, from, shape, between(random, 30, 40) * unit * scale, 0.45, random)],
    blades: [],
    anchors: [from, top]
  }
}

export const seedPlan = (stroke: ReadonlyArray<Point>, seed: number, unit: number, shape?: FlowerShape): PlantPlan => {
  const random = seededRandom(seed)
  const start = stroke[0]
  if (start === undefined) {
    return EmptyPlan
  }
  const path = smooth(resample(stroke, 6 * unit), 3)
  const total = pathLength(path)
  if (total < 24 * unit) {
    return sprout(start, unit, random, shape ?? pickShape(random), 1)
  }
  const shoots: Array<Shoot> = [{ points: path, start: 0, end: 0.5, width: 7 * unit, stretch: false }]
  const leaves: Array<Leaf> = []
  const blooms: Array<Bloom> = []
  const anchors: Array<Point> = [...resample(path, 40 * unit)]
  let walked = 0
  let nextShoot = between(random, 30, 60) * unit
  let nextLeaf = between(random, 18, 30) * unit
  let side = random() < 0.5 ? -1 : 1
  for (let index = 1; index < path.length; index++) {
    const point = path[index]
    const previous = path[index - 1]
    if (!point || !previous) {
      continue
    }
    walked += Math.hypot(point.x - previous.x, point.y - previous.y)
    const at = walked / total
    if (walked >= nextLeaf) {
      leaves.push({
        at: point,
        angle: directionAt(path, index) + side * between(random, 0.7, 1.2),
        size: between(random, 18, 26) * unit,
        start: at * 0.5 + 0.05
      })
      side = -side
      nextLeaf = walked + between(random, 26, 40) * unit
    }
    if (walked >= nextShoot && walked < total - 30 * unit) {
      const length = between(random, 34, 80) * unit
      const stem = curve(point, upward(random, 0.7), length, between(random, -0.8, 0.8), 8)
      const begin = at * 0.5
      shoots.push({ points: stem, start: begin, end: begin + 0.2, width: 5 * unit, stretch: true })
      blooms.push(
        bloomAt(
          stem.at(-1) ?? point,
          point,
          shape ?? pickShape(random),
          between(random, 18, 30) * unit,
          begin + 0.2,
          random
        )
      )
      anchors.push(stem.at(-1) ?? point)
      nextShoot = walked + between(random, 55, 95) * unit
    }
  }
  const end = path.at(-1) ?? start
  blooms.push(
    bloomAt(end, path.at(-2) ?? end, shape ?? pickShape(random), between(random, 28, 38) * unit, 0.52, random)
  )
  return { shoots, leaves, blooms, blades: [], anchors }
}

const spiral = (
  from: Point,
  angle: number,
  curl: number,
  radius: number,
  turns: number,
  steps: number
): Array<Point> => {
  const result: Array<Point> = [from]
  let heading = angle
  let x = from.x
  let y = from.y
  const total = turns * Math.PI * 2
  for (let step = 1; step <= steps; step++) {
    const share = step / steps
    const reach = radius * (1 - share * 0.85)
    const turn = (total / steps) * curl
    const stride = reach * Math.abs(turn) || reach / steps
    heading += turn
    x += Math.cos(heading) * stride
    y += Math.sin(heading) * stride
    result.push({ x, y })
  }
  return result
}

export const vinePlan = (stroke: ReadonlyArray<Point>, seed: number, unit: number): PlantPlan => {
  const random = seededRandom(seed)
  const start = stroke[0]
  if (start === undefined) {
    return EmptyPlan
  }
  const raw = smooth(resample(stroke, 6 * unit), 3)
  const path =
    pathLength(raw) < 24 * unit ? curve(start, upward(random, 0.4), 80 * unit, between(random, -1.2, 1.2), 14) : raw
  const total = pathLength(path)
  const shoots: Array<Shoot> = [{ points: path, start: 0, end: 0.6, width: 6 * unit, stretch: false }]
  const leaves: Array<Leaf> = []
  const blooms: Array<Bloom> = []
  let walked = 0
  let nextLeaf = between(random, 14, 24) * unit
  let nextTendril = between(random, 30, 50) * unit
  let nextBud = between(random, 70, 110) * unit
  let side = 1
  for (let index = 1; index < path.length; index++) {
    const point = path[index]
    const previous = path[index - 1]
    if (!point || !previous) {
      continue
    }
    walked += Math.hypot(point.x - previous.x, point.y - previous.y)
    const at = (walked / total) * 0.6
    const heading = directionAt(path, index)
    if (walked >= nextLeaf) {
      leaves.push({
        at: point,
        angle: heading + side * between(random, 0.8, 1.3),
        size: between(random, 14, 22) * unit,
        start: at
      })
      side = -side
      nextLeaf = walked + between(random, 18, 28) * unit
    }
    if (walked >= nextTendril) {
      const curl = side
      const tendril = spiral(
        point,
        heading + curl * 1.1,
        curl,
        between(random, 10, 16) * unit,
        between(random, 1.2, 1.8),
        22
      )
      shoots.push({ points: tendril, start: at, end: at + 0.3, width: 2.5 * unit, stretch: false })
      nextTendril = walked + between(random, 40, 60) * unit
    }
    if (walked >= nextBud) {
      blooms.push(
        bloomAt(point, previous, random() < 0.5 ? "star" : "daisy", between(random, 10, 15) * unit, at + 0.15, random)
      )
      nextBud = walked + between(random, 90, 140) * unit
    }
  }
  return { shoots, leaves, blooms, blades: [], anchors: resample(path, 40 * unit) }
}

export const grassPlan = (
  stroke: ReadonlyArray<Point>,
  seed: number,
  unit: number,
  maxBlades: number,
  flowerEvery: number
): PlantPlan => {
  const random = seededRandom(seed)
  const raw = spreadAlong(stroke, 7 * unit, Math.floor(maxBlades / 2))
  const spots =
    raw.length === 1
      ? Array.from({ length: 5 }, (_, index) => ({ x: (raw[0]?.x ?? 0) + (index - 2) * 7 * unit, y: raw[0]?.y ?? 0 }))
      : raw
  const blades: Array<Blade> = []
  const blooms: Array<Bloom> = []
  spots.forEach((base, index) => {
    const share = spots.length <= 1 ? 0 : index / (spots.length - 1)
    for (let tuft = 0; tuft < 2; tuft++) {
      if (blades.length >= maxBlades) {
        return
      }
      const height = between(random, 30, 70) * unit
      const lean = between(random, -0.4, 0.4)
      const foot = { x: base.x + between(random, -3, 3) * unit, y: base.y + between(random, -2, 2) * unit }
      const tip = { x: foot.x + Math.sin(lean) * height, y: foot.y - Math.cos(lean) * height }
      blades.push({
        base: foot,
        tip,
        bend: { x: foot.x + Math.sin(lean) * height * 0.2, y: foot.y - height * 0.55 },
        width: between(random, 5, 9) * unit,
        shade: Math.floor(random() * 3),
        start: share * 0.55 + random() * 0.15
      })
      if (flowerEvery > 0 && random() < 1 / flowerEvery) {
        blooms.push(bloomAt(tip, foot, "daisy", between(random, 7, 10) * unit, share * 0.55 + 0.3, random))
      }
    }
  })
  return { shoots: [], leaves: [], blooms, blades, anchors: resample(spots, 30 * unit) }
}

export const stampPlan = (at: Point, shape: FlowerShape, seed: number, unit: number): PlantPlan => {
  const random = seededRandom(seed)
  const length = between(random, 50, 70) * unit
  const foot = { x: at.x + between(random, -8, 8) * unit, y: at.y + length }
  const stem = curve(foot, -Math.PI / 2 + Math.atan2(at.x - foot.x, length), length, 0, 8)
  return {
    shoots: [{ points: stem, start: 0, end: 0.35, width: 6 * unit, stretch: true }],
    leaves: [
      { at: stem[3] ?? foot, angle: -Math.PI / 2 - 1, size: 20 * unit, start: 0.2 },
      { at: stem[5] ?? foot, angle: -Math.PI / 2 + 1, size: 18 * unit, start: 0.28 }
    ],
    blooms: [bloomAt(stem.at(-1) ?? at, foot, shape, between(random, 38, 48) * unit, 0.3, random)],
    blades: [],
    anchors: [at, foot]
  }
}

export const petalLayout = (
  shape: FlowerShape,
  petals: number,
  radius: number,
  open: number,
  turn: number
): Array<Petal> => {
  const spread = 0.7 + 0.3 * clamp(open, 0, 1)
  const ring = (count: number, distance: number, length: number, width: number, offset: number, layer: number) =>
    Array.from({ length: count }, (_, index) => ({
      angle: turn + offset + (index / count) * Math.PI * 2,
      distance: distance * spread,
      length: length * spread,
      width,
      ring: layer
    }))
  switch (shape) {
    case "daisy":
      return ring(petals, radius * 0.5, radius * 0.55, radius * 0.17, 0, 0)
    case "star":
      return ring(petals, radius * 0.45, radius * 0.6, radius * 0.3, -Math.PI / 2, 0)
    case "poppy":
      return ring(petals, radius * 0.42, radius * 0.5, radius * 0.5, 0, 0)
    case "rose":
      return [
        ...ring(petals, radius * 0.5, radius * 0.46, radius * 0.42, 0, 0),
        ...ring(petals, radius * 0.32, radius * 0.34, radius * 0.32, Math.PI / petals, 1),
        ...ring(Math.max(3, petals - 2), radius * 0.15, radius * 0.22, radius * 0.22, 0.3, 2)
      ]
    case "tulip": {
      const fan = 0.32 + 0.38 * clamp(open, 0, 1)
      return [-fan, 0, fan].map((offset, index) => ({
        angle: -Math.PI / 2 + offset,
        distance: radius * 0.42 * spread,
        length: radius * 0.5 * spread,
        width: radius * (index === 1 ? 0.3 : 0.27),
        ring: index === 1 ? 1 : 0
      }))
    }
  }
}

const nearCount = (anchor: Point, stroke: ReadonlyArray<Point>, radius: number): number =>
  stroke.reduce((count, point) => (Math.hypot(point.x - anchor.x, point.y - anchor.y) <= radius ? count + 1 : count), 0)

export const boostFor = (
  anchors: ReadonlyArray<Point>,
  strokes: ReadonlyArray<ReadonlyArray<Point>>,
  options: { readonly radius: number; readonly step: number; readonly max: number; readonly soak: number }
): number => {
  const total = strokes.reduce((sum, stroke) => {
    const touched = anchors.reduce((best, anchor) => Math.max(best, nearCount(anchor, stroke, options.radius)), 0)
    return sum + options.step * Math.min(1, touched / options.soak)
  }, 0)
  return Math.min(options.max, total)
}

export const surpriseFor = (
  plants: number,
  every: number,
  anchors: ReadonlyArray<Point>,
  seed: number
): Surprise | null => {
  if (every <= 0 || plants === 0 || plants % every !== 0 || anchors.length === 0) {
    return null
  }
  const random = seededRandom(seed)
  const kind = SurpriseKinds[Math.floor(random() * SurpriseKinds.length)] ?? "ladybug"
  const home = anchors[Math.floor(random() * anchors.length)] ?? anchors[0]
  return home ? { kind, home, seed } : null
}

export const flutter = (home: Point, seconds: number, seed: number, reach: number): Point => {
  const phase = (seed % 1000) / 159
  return {
    x: home.x + Math.sin(seconds * 0.9 + phase) * reach + Math.sin(seconds * 2.3 + phase) * reach * 0.25,
    y: home.y - reach * 0.6 + Math.sin(seconds * 1.4 + phase * 2) * reach * 0.45
  }
}

export const mergePlans = (plans: ReadonlyArray<PlantPlan>): PlantPlan => ({
  shoots: plans.flatMap((plan) => plan.shoots),
  leaves: plans.flatMap((plan) => plan.leaves),
  blooms: plans.flatMap((plan) => plan.blooms),
  blades: plans.flatMap((plan) => plan.blades),
  anchors: plans.flatMap((plan) => plan.anchors)
})
