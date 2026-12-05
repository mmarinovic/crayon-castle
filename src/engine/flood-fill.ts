import { AppConfig } from "../config.ts"
import { NeighbourCount, neighbourAt } from "./grid.ts"
import type { LineLayer } from "./line-layer.ts"

export const REGION = 1
export const TUCK = 2

export interface FillOptions {
  readonly snapRadius?: number
  readonly tuck?: number
}

export function snapToOpen(layer: LineLayer, x: number, y: number, radius: number): number {
  const { size, wall } = layer
  const start = y * size + x
  if (!wall[start]) {
    return start
  }
  for (let r = 1; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      const yy = y + dy
      if (yy < 0 || yy >= size) {
        continue
      }
      const edgeRow = dy === -r || dy === r
      const step = edgeRow ? 1 : 2 * r
      for (let dx = -r; dx <= r; dx += step) {
        const xx = x + dx
        if (xx < 0 || xx >= size) {
          continue
        }
        const i = yy * size + xx
        if (!wall[i]) {
          return i
        }
      }
    }
  }
  return -1
}

export function regionAt(layer: LineLayer, x: number, y: number, opts: FillOptions = {}): Uint8Array | null {
  const { size, wall, alpha } = layer
  const px = Math.max(0, Math.min(size - 1, Math.floor(x)))
  const py = Math.max(0, Math.min(size - 1, Math.floor(y)))
  const start = snapToOpen(layer, px, py, opts.snapRadius ?? AppConfig.fill.snapRadius)
  if (start < 0) {
    return null
  }

  const mask = new Uint8Array(size * size)
  const stack = new Int32Array(size * size)
  let sp = 0
  stack[sp++] = start
  mask[start] = REGION
  let edge: Array<number> = []

  while (sp) {
    const i = stack[--sp] ?? 0
    for (let side = 0; side < NeighbourCount; side++) {
      const n = neighbourAt(i, size, side)
      if (n < 0) {
        continue
      }
      if (mask[n]) {
        continue
      }
      if (wall[n]) {
        if (alpha[n]) {
          mask[n] = TUCK
          edge.push(n)
        }
        continue
      }
      mask[n] = REGION
      stack[sp++] = n
    }
  }

  for (let pass = 0; pass < (opts.tuck ?? AppConfig.fill.tuck); pass++) {
    const next: Array<number> = []
    for (const i of edge) {
      for (let side = 0; side < NeighbourCount; side++) {
        const n = neighbourAt(i, size, side)
        if (n < 0) {
          continue
        }
        if (!mask[n] && wall[n]) {
          mask[n] = TUCK
          next.push(n)
        }
      }
    }
    edge = next
  }
  return mask
}
