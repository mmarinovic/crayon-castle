export interface Point {
  readonly x: number
  readonly y: number
}

export type Polygon = ReadonlyArray<Point>

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export const distance = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y)

export const pathLength = (points: ReadonlyArray<Point>): number =>
  points.reduce((total, point, index) => {
    const previous = points[index - 1]
    return previous === undefined ? total : total + distance(previous, point)
  }, 0)

export const signedArea = (polygon: Polygon): number => {
  let total = 0
  for (let index = 0; index < polygon.length; index++) {
    const from = polygon[index]
    const to = polygon[(index + 1) % polygon.length]
    if (from !== undefined && to !== undefined) {
      total += from.x * to.y - to.x * from.y
    }
  }
  return total / 2
}

export const polygonArea = (polygon: Polygon): number => Math.abs(signedArea(polygon))

export const pointInPolygon = (point: Point, polygon: Polygon): boolean => {
  let inside = false
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const current = polygon[index]
    const before = polygon[previous]
    if (current === undefined || before === undefined) {
      continue
    }
    if (
      current.y > point.y !== before.y > point.y &&
      point.x < ((before.x - current.x) * (point.y - current.y)) / (before.y - current.y) + current.x
    ) {
      inside = !inside
    }
  }
  return inside
}

export const starPolygon = (center: Point, outer: number, inner: number, points = 5): Polygon =>
  Array.from({ length: points * 2 }, (_, index) => {
    const angle = -Math.PI / 2 + (Math.PI * index) / points
    const radius = index % 2 === 0 ? outer : inner
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius }
  })

export const heartCurve = (t: number): Point => ({
  x: 16 * Math.pow(Math.sin(t), 3),
  y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
})

export const heartPolygon = (center: Point, size: number, steps = 40): Polygon =>
  Array.from({ length: steps }, (_, index) => {
    const { x, y } = heartCurve((2 * Math.PI * index) / steps)
    return { x: center.x + (x / 16) * size, y: center.y - (y / 16) * size }
  })
