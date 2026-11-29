import { AppConfig } from "../config.ts"
import type { Point } from "../domain/coloring.ts"

export interface View {
  readonly scale: number
  readonly x: number
  readonly y: number
}

export const IDENTITY: View = { scale: 1, x: 0, y: 0 }
export const MIN_SCALE = AppConfig.zoom.min
export const MAX_SCALE = AppConfig.zoom.max

export function clampView(v: View, boardSize: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale))
  const min = boardSize - boardSize * scale
  return { scale, x: Math.min(0, Math.max(min, v.x)), y: Math.min(0, Math.max(min, v.y)) }
}

export function zoomAt(v: View, focus: Point, factor: number, boardSize: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor))
  const px = (focus.x - v.x) / v.scale
  const py = (focus.y - v.y) / v.scale
  return clampView({ scale, x: focus.x - px * scale, y: focus.y - py * scale }, boardSize)
}

export interface PinchStart {
  readonly view: View
  readonly mid: Point
  readonly distance: number
}

export function pinch(start: PinchStart, mid: Point, distance: number, boardSize: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, start.view.scale * (distance / Math.max(1, start.distance))))
  const px = (start.mid.x - start.view.x) / start.view.scale
  const py = (start.mid.y - start.view.y) / start.view.scale
  return clampView({ scale, x: mid.x - px * scale, y: mid.y - py * scale }, boardSize)
}

export const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
