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
