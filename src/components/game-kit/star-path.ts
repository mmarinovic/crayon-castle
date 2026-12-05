import { starPolygon } from "../../engine/geometry.ts"

export const starPath = (x: number, y: number, radius: number): string => {
  const points = starPolygon({ x, y }, radius, radius * 0.42).map(
    (point) => `${Math.round(point.x * 10) / 10} ${Math.round(point.y * 10) / 10}`
  )
  return `M${points.join(" L")} Z`
}
