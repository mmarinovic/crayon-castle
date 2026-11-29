import { AppConfig } from "../config.ts"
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
      for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx
        const yy = y + dy
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) {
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

function neighbours(i: number, size: number): Array<number> {
  const x = i % size
  const out: Array<number> = []
  if (x > 0) {
    out.push(i - 1)
  }
  if (x < size - 1) {
    out.push(i + 1)
  }
  if (i >= size) {
    out.push(i - size)
  }
  if (i < size * size - size) {
    out.push(i + size)
  }
  return out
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
    const i = stack[--sp]!
    for (const n of neighbours(i, size)) {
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
      for (const n of neighbours(i, size)) {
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
