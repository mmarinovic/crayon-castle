import { AppConfig } from "../config.ts"
import { LineScenes, SceneHeight } from "../constants/line-pictures.ts"
import type { LineKind } from "../constants/line-pictures.ts"
import { levelAt } from "./staircase.ts"
import { randomInt, seededRandom } from "./random.ts"
import { pointAt } from "./trace-letters.ts"
import type { TracePoint } from "./trace-letters.ts"

const Config = AppConfig.linePictures

export interface LineStroke {
  readonly kind: LineKind
  readonly points: ReadonlyArray<TracePoint>
  readonly floor: number
  readonly center: TracePoint
  readonly radius: number
}

const samples = 64

const along = (count: number, at: (t: number) => TracePoint): ReadonlyArray<TracePoint> =>
  Array.from({ length: count + 1 }, (_, index) => at(index / count))

const flat = (kind: LineKind, points: ReadonlyArray<TracePoint>): LineStroke => ({
  kind,
  points,
  floor: SceneHeight,
  center: { x: 0, y: 0 },
  radius: 0
})

const strokeFor = (kind: LineKind, slot: number, random: () => number): LineStroke => {
  const x0 = 0.08
  const x1 = 0.92
  switch (kind) {
    case "ground": {
      const y = 0.6 + slot * 0.012
      return flat(kind, [
        { x: x0, y },
        { x: x1, y }
      ])
    }
    case "rainbow": {
      const center = { x: 0.5, y: 0.5 }
      const radius = 0.27 + randomInt(random, 0, 3) * 0.01
      return {
        kind,
        points: along(samples, (t) => ({
          x: center.x - radius * Math.cos(Math.PI * t),
          y: center.y - radius * Math.sin(Math.PI * t)
        })),
        floor: SceneHeight,
        center,
        radius
      }
    }
    case "sea": {
      const y = 0.5 + slot * 0.03
      const waves = randomInt(random, 3, 4) + (slot > 1 ? 1 : 0)
      return flat(
        kind,
        along(samples, (t) => ({ x: x0 + (x1 - x0) * t, y: y + 0.03 * Math.sin(t * waves * 2 * Math.PI) }))
      )
    }
    case "mountains": {
      const base = 0.3 + slot * 0.04
      const peaks = randomInt(random, 2, 3) + (slot > 1 ? 1 : 0)
      const points = Array.from({ length: peaks * 2 + 1 }, (_, index) => ({
        x: x0 + ((x1 - x0) * index) / (peaks * 2),
        y: index % 2 === 0 ? base : base - 0.15
      }))
      return { ...flat(kind, points), floor: SceneHeight }
    }
    case "hills": {
      const base = 0.5
      const bumps = randomInt(random, 2, 3)
      return flat(
        kind,
        along(samples, (t) => ({ x: x0 + (x1 - x0) * t, y: base - 0.08 * Math.abs(Math.sin(t * bumps * Math.PI)) }))
      )
    }
    case "wind": {
      const y = 0.12
      const loops = randomInt(random, 3, 4)
      const end = slot === 0 ? x1 : 0.6
      const step = (end - x0 - 0.06) / (loops * 2 * Math.PI)
      const size = 0.04
      return flat(
        kind,
        along(samples * 2, (t) => {
          const phi = t * loops * 2 * Math.PI
          return { x: x0 + 0.03 + step * phi - size * Math.sin(phi), y: y + size * Math.cos(phi) - size }
        })
      )
    }
    case "sun": {
      const center = { x: 0.82, y: 0.15 }
      const radius = 0.1
      const turns = 2
      return {
        kind,
        points: along(samples * 2, (t) => {
          const angle = -Math.PI / 2 + t * turns * 2 * Math.PI
          const r = radius * (1 - t * 0.85)
          return { x: center.x + r * Math.cos(angle), y: center.y + r * Math.sin(angle) }
        }),
        floor: SceneHeight,
        center,
        radius
      }
    }
  }
}

export const lineLevelCount = LineScenes.length

export const makeLineScene = (level: number, seed: number): ReadonlyArray<LineStroke> => {
  const random = seededRandom(seed)
  return levelAt(LineScenes, level).map((kind, slot) => strokeFor(kind, slot, random))
}

export const startsNear = (stroke: LineStroke, progress: number, point: TracePoint): boolean => {
  const pen = pointAt(stroke.points, progress)
  return Math.hypot(pen.x - point.x, pen.y - point.y) <= Config.startReach
}

export const isSceneDone = (scene: ReadonlyArray<LineStroke>, stroke: number): boolean => stroke >= scene.length

export const fillPolygon = (stroke: LineStroke): ReadonlyArray<TracePoint> => {
  const first = stroke.points[0]
  const last = stroke.points.at(-1)
  return first === undefined || last === undefined
    ? []
    : [
        { x: first.x - 0.1, y: first.y },
        ...stroke.points,
        { x: last.x + 0.1, y: last.y },
        { x: last.x + 0.1, y: stroke.floor },
        { x: first.x - 0.1, y: stroke.floor }
      ]
}
