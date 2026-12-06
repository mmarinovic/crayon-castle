import { DotAlphabets } from "../constants/trace-letters.ts"
import type { LanguageCode } from "../domain/language.ts"

export interface DotPoint {
  readonly x: number
  readonly y: number
}

export type DotLabels = "numbers" | "letters"

export type DotTap =
  | { readonly _tag: "Connected"; readonly index: number }
  | { readonly _tag: "Wrong"; readonly index: number }
  | { readonly _tag: "Missed" }

export const toDotPoints = (flat: ReadonlyArray<number>): ReadonlyArray<DotPoint> =>
  Array.from({ length: Math.floor(flat.length / 2) }, (_, index) => ({
    x: flat[index * 2] ?? 0,
    y: flat[index * 2 + 1] ?? 0
  }))

const gap = (a: DotPoint, b: DotPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

const triangleArea = (a: DotPoint, b: DotPoint, c: DotPoint): number =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2

export const simplifyOutline = (points: ReadonlyArray<DotPoint>, count: number): ReadonlyArray<DotPoint> => {
  const kept = [...points]
  while (kept.length > Math.max(3, count)) {
    let weakest = -1
    let smallest = Number.POSITIVE_INFINITY
    for (let index = 1; index < kept.length; index++) {
      const previous = kept[index - 1]
      const current = kept[index]
      const next = kept[(index + 1) % kept.length]
      if (previous === undefined || current === undefined || next === undefined) {
        continue
      }
      const area = triangleArea(previous, current, next)
      if (area < smallest) {
        smallest = area
        weakest = index
      }
    }
    if (weakest < 0) {
      break
    }
    kept.splice(weakest, 1)
  }
  return kept
}

export const puzzleDots = (flat: ReadonlyArray<number>, easy: boolean, easyCount: number): ReadonlyArray<DotPoint> => {
  const points = toDotPoints(flat)
  return easy ? simplifyOutline(points, easyCount) : points
}

export const nearestDot = (dots: ReadonlyArray<DotPoint>, point: DotPoint, radius: number): number | null => {
  let best: number | null = null
  let bestGap = radius
  dots.forEach((dot, index) => {
    const distance = gap(dot, point)
    if (distance <= bestGap) {
      best = index
      bestGap = distance
    }
  })
  return best
}

export const isComplete = (dots: ReadonlyArray<DotPoint>, connected: number): boolean =>
  dots.length > 0 && connected >= dots.length

export const tapDot = (dots: ReadonlyArray<DotPoint>, connected: number, point: DotPoint, radius: number): DotTap => {
  const expected = dots[connected]
  if (expected === undefined) {
    return { _tag: "Missed" }
  }
  if (gap(expected, point) <= radius) {
    return { _tag: "Connected", index: connected }
  }
  const nearest = nearestDot(dots, point, radius)
  return nearest === null || nearest < connected ? { _tag: "Missed" } : { _tag: "Wrong", index: nearest }
}

export const afterTap = (connected: number, tap: DotTap): number =>
  tap._tag === "Connected" ? connected + 1 : connected

const signedArea = (points: ReadonlyArray<DotPoint>): number =>
  points.reduce((total, point, index) => {
    const next = points[(index + 1) % points.length] ?? point
    return total + point.x * next.y - next.x * point.y
  }, 0) / 2

export const labelSpot = (dots: ReadonlyArray<DotPoint>, index: number, distance: number): DotPoint => {
  const dot = dots[index] ?? { x: 0, y: 0 }
  const previous = dots[(index - 1 + dots.length) % dots.length] ?? dot
  const next = dots[(index + 1) % dots.length] ?? dot
  const dx = next.x - previous.x
  const dy = next.y - previous.y
  const length = Math.hypot(dx, dy) || 1
  const turn = signedArea(dots) >= 0 ? 1 : -1
  return { x: dot.x + (turn * dy * distance) / length, y: dot.y - (turn * dx * distance) / length }
}

export type DotLanguage = keyof typeof DotAlphabets

const isDotLanguage = (language: string): language is DotLanguage => Object.hasOwn(DotAlphabets, language)

export const dotAlphabetFor = (language: LanguageCode): ReadonlyArray<string> =>
  isDotLanguage(language) ? DotAlphabets[language] : DotAlphabets.en

export const dotLabel = (index: number, labels: DotLabels, alphabet: ReadonlyArray<string>): string =>
  labels === "letters" ? (alphabet[index] ?? String(index + 1)) : String(index + 1)

export interface LabelRules {
  readonly reaches: ReadonlyArray<number>
  readonly directions: number
  readonly fontSize: number
  readonly charWidth: number
  readonly capHeight: number
  readonly halo: number
  readonly dotRadius: number
  readonly lineWidth: number
  readonly comfort: number
  readonly edge: number
}

interface LabelBox {
  readonly x: number
  readonly y: number
  readonly halfWidth: number
  readonly halfHeight: number
}

const boxOf = (center: DotPoint, label: string, rules: LabelRules): LabelBox => ({
  x: center.x,
  y: center.y,
  halfWidth: (rules.fontSize * rules.charWidth * Math.max(1, label.length)) / 2 + rules.halo,
  halfHeight: (rules.fontSize * rules.capHeight) / 2 + rules.halo
})

const boxToPoint = (box: LabelBox, point: DotPoint): number =>
  Math.hypot(
    Math.max(Math.abs(point.x - box.x) - box.halfWidth, 0),
    Math.max(Math.abs(point.y - box.y) - box.halfHeight, 0)
  )

const boxToBox = (one: LabelBox, other: LabelBox): number =>
  Math.hypot(
    Math.max(Math.abs(one.x - other.x) - one.halfWidth - other.halfWidth, 0),
    Math.max(Math.abs(one.y - other.y) - one.halfHeight - other.halfHeight, 0)
  )

const pointToSegment = (point: DotPoint, from: DotPoint, to: DotPoint): number => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length))
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy))
}

const segmentCrossesBox = (box: LabelBox, from: DotPoint, to: DotPoint): boolean => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const edges: ReadonlyArray<readonly [number, number]> = [
    [-dx, from.x - (box.x - box.halfWidth)],
    [dx, box.x + box.halfWidth - from.x],
    [-dy, from.y - (box.y - box.halfHeight)],
    [dy, box.y + box.halfHeight - from.y]
  ]
  let low = 0
  let high = 1
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) {
        return false
      }
      continue
    }
    const ratio = q / p
    if (p < 0) {
      low = Math.max(low, ratio)
    } else {
      high = Math.min(high, ratio)
    }
    if (low > high) {
      return false
    }
  }
  return true
}

const cornersOf = (box: LabelBox): ReadonlyArray<DotPoint> => [
  { x: box.x - box.halfWidth, y: box.y - box.halfHeight },
  { x: box.x + box.halfWidth, y: box.y - box.halfHeight },
  { x: box.x + box.halfWidth, y: box.y + box.halfHeight },
  { x: box.x - box.halfWidth, y: box.y + box.halfHeight }
]

const boxToSegment = (box: LabelBox, from: DotPoint, to: DotPoint): number =>
  segmentCrossesBox(box, from, to)
    ? 0
    : Math.min(
        boxToPoint(box, from),
        boxToPoint(box, to),
        ...cornersOf(box).map((corner) => pointToSegment(corner, from, to))
      )

const segmentsOf = (dots: ReadonlyArray<DotPoint>): ReadonlyArray<readonly [DotPoint, DotPoint]> =>
  dots.length < 2 ? [] : dots.map((dot, index) => [dot, dots[(index + 1) % dots.length] ?? dot] as const)

const boxClearance = (
  dots: ReadonlyArray<DotPoint>,
  boxes: ReadonlyArray<LabelBox | null>,
  index: number,
  box: LabelBox,
  rules: LabelRules
): number => {
  let clearance = Math.min(
    box.x - box.halfWidth + rules.edge,
    1 + rules.edge - box.x - box.halfWidth,
    box.y - box.halfHeight + rules.edge,
    1 + rules.edge - box.y - box.halfHeight
  )
  for (const dot of dots) {
    clearance = Math.min(clearance, boxToPoint(box, dot) - rules.dotRadius)
  }
  for (const [from, to] of segmentsOf(dots)) {
    clearance = Math.min(clearance, boxToSegment(box, from, to) - rules.lineWidth / 2)
  }
  boxes.forEach((other, otherIndex) => {
    if (other !== null && otherIndex !== index) {
      clearance = Math.min(clearance, boxToBox(box, other))
    }
  })
  return clearance
}

const angleGap = (one: number, other: number): number => {
  const gap = Math.abs(one - other) % (2 * Math.PI)
  return gap > Math.PI ? 2 * Math.PI - gap : gap
}

const bestBox = (
  dots: ReadonlyArray<DotPoint>,
  labels: ReadonlyArray<string>,
  boxes: ReadonlyArray<LabelBox | null>,
  index: number,
  rules: LabelRules
): LabelBox => {
  const dot = dots[index] ?? { x: 0, y: 0 }
  const label = labels[index] ?? ""
  const outward = labelSpot(dots, index, 1)
  const preferred = Math.atan2(outward.y - dot.y, outward.x - dot.x)
  let best = boxOf(dot, label, rules)
  let bestScore = Number.NEGATIVE_INFINITY
  rules.reaches.forEach((reach, step) => {
    for (let turn = 0; turn < rules.directions; turn++) {
      const angle = preferred + (turn * 2 * Math.PI) / rules.directions
      const box = boxOf({ x: dot.x + Math.cos(angle) * reach, y: dot.y + Math.sin(angle) * reach }, label, rules)
      const clearance = boxClearance(dots, boxes, index, box, rules)
      const score = Math.min(clearance, rules.comfort) - step * 0.004 - angleGap(angle, preferred) * 0.0015
      if (score > bestScore) {
        bestScore = score
        best = box
      }
    }
  })
  return best
}

export const placeLabels = (
  dots: ReadonlyArray<DotPoint>,
  labels: ReadonlyArray<string>,
  rules: LabelRules
): ReadonlyArray<DotPoint> => {
  const boxes: Array<LabelBox | null> = dots.map(() => null)
  for (let pass = 0; pass < 2; pass++) {
    dots.forEach((_, index) => {
      boxes[index] = bestBox(dots, labels, boxes, index, rules)
    })
  }
  return boxes.map((box, index) => (box === null ? (dots[index] ?? { x: 0, y: 0 }) : { x: box.x, y: box.y }))
}

export const labelClearance = (
  dots: ReadonlyArray<DotPoint>,
  labels: ReadonlyArray<string>,
  spots: ReadonlyArray<DotPoint>,
  rules: LabelRules
): number => {
  const boxes = spots.map((spot, index) => boxOf(spot, labels[index] ?? "", rules))
  return Math.min(...boxes.map((box, index) => boxClearance(dots, boxes, index, box, rules)))
}
