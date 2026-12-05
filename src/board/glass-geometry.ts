import { AppConfig } from "../config.ts"
import { ClearGlass, GlassColors } from "../constants/stained-glass.ts"
import { archPolygon, lightPatch, sunElevation, sunPoint, windowPanes } from "../engine/stained-glass.ts"
import type { Segment, WindowDesign } from "../engine/stained-glass.ts"
import type { Point, Polygon } from "../engine/geometry.ts"

export const config = AppConfig.stainedGlass
export const windowBox = config.window
const windowSize = { width: windowBox.width, height: windowBox.height }

const cache = new Map<string, ReadonlyArray<Polygon>>()

export const panesOf = (design: WindowDesign, segments: ReadonlyArray<Segment>): ReadonlyArray<Polygon> => {
  const key = `${design}:${JSON.stringify(segments)}`
  const found = cache.get(key)
  if (found !== undefined) {
    return found
  }
  const panes = windowPanes(design, windowSize, segments)
  if (cache.size > 60) {
    cache.clear()
  }
  cache.set(key, panes)
  return panes
}

export const archOutline: Polygon = archPolygon(windowSize, 48)

export const toScene = (point: Point): Point => ({ x: point.x + windowBox.x, y: point.y + windowBox.y })

export const toWindow = (point: Point): Point => ({ x: point.x - windowBox.x, y: point.y - windowBox.y })

export const pointsOf = (polygon: Polygon): string =>
  polygon.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")

export const sunAt = (t: number): Point => sunPoint(t, config.sky)

export const patchOf = (pane: Polygon, t: number): Polygon => lightPatch(pane.map(toScene), t, config.light)

export const glowOf = (t: number, night: boolean): number =>
  night
    ? 0.06
    : 0.06 +
      0.1 *
        ((sunElevation(t, config.light) - config.light.minElevation) /
          (config.light.maxElevation - config.light.minElevation))

export const skyColors = (t: number, night: boolean): readonly [string, string] =>
  night
    ? [GlassColors.skyNight, GlassColors.skyNightLow]
    : Math.sin(Math.PI * t) < 0.45
      ? [GlassColors.skyDawn, GlassColors.skyDay]
      : [GlassColors.skyDay, GlassColors.skyDayLow]

export const glassOf = (fill: string | null, night: boolean): string =>
  fill ?? (night ? GlassColors.emptyGlassNight : GlassColors.emptyGlass)

export const lightOf = (fill: string | null): string => fill ?? ClearGlass

export interface Brick {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export const wallBricks: ReadonlyArray<Brick> = Array.from({ length: 10 }, (_, row) => {
  const height = 62
  const y = 184 + row * height
  const offset = row % 2 === 0 ? 0 : -70
  return Array.from({ length: 7 }, (_, column) => ({ x: offset + column * 140, y, width: 140, height }))
})
  .flat()
  .filter((brick) => brick.y < config.light.floorY)

export const floorLines = (): ReadonlyArray<readonly [Point, Point]> => {
  const top = config.light.floorY
  const bottom = config.scene.height
  const center = config.scene.width / 2
  const rays = Array.from({ length: 11 }, (_, index) => {
    const x = -300 + index * 140
    return [
      { x: center + (x - center) * 0.55, y: top },
      { x, y: bottom }
    ] as const
  })
  const rows = [0.12, 0.3, 0.55, 0.85].map((share) => {
    const y = top + (bottom - top) * share
    return [
      { x: 0, y },
      { x: config.scene.width, y }
    ] as const
  })
  return [...rays, ...rows]
}

export const skyStars: ReadonlyArray<Point> = [
  { x: 140, y: 52 },
  { x: 230, y: 110 },
  { x: 330, y: 42 },
  { x: 470, y: 120 },
  { x: 560, y: 58 },
  { x: 660, y: 112 },
  { x: 720, y: 40 },
  { x: 90, y: 128 },
  { x: 400, y: 80 }
]
