import { AppConfig } from "../config.ts"
import type { Point, Rgba } from "../domain/coloring.ts"

export interface LineLayer {
  readonly size: number
  readonly alpha: Uint8Array
  readonly wall: Uint8Array
}

const NOISE_FLOOR = AppConfig.fill.noiseFloor
const WALL_THRESHOLD = AppConfig.fill.wallThreshold

export interface LineLayerBuild {
  readonly layer: LineLayer
  readonly overlay: Uint8ClampedArray<ArrayBuffer>
}

export function buildLineLayer(pixels: Uint8ClampedArray, size: number, ink: Omit<Rgba, "a">): LineLayerBuild {
  const count = size * size
  const alpha = new Uint8Array(count)
  const wall = new Uint8Array(count)
  const overlay = new Uint8ClampedArray(count * 4)
  for (let i = 0, j = 0; i < count; i++, j += 4) {
    let a = 255 - Math.round(((pixels[j] ?? 255) + (pixels[j + 1] ?? 255) + (pixels[j + 2] ?? 255)) / 3)
    if (a < NOISE_FLOOR) {
      a = 0
    }
    alpha[i] = a
    wall[i] = a > WALL_THRESHOLD ? 1 : 0
    overlay[j] = ink.r
    overlay[j + 1] = ink.g
    overlay[j + 2] = ink.b
    overlay[j + 3] = a
  }
  return { layer: { size, alpha, wall }, overlay }
}

export const nearestWall = (layer: LineLayer, x: number, y: number, radius: number): Point | null => {
  const { size, wall } = layer
  const cx = Math.round(x)
  const cy = Math.round(y)
  let best: Point | null = null
  let bestDistance = radius * radius + 1
  for (let dy = -radius; dy <= radius; dy++) {
    const yy = cy + dy
    if (yy < 0 || yy >= size) {
      continue
    }
    for (let dx = -radius; dx <= radius; dx++) {
      const xx = cx + dx
      const distance = dx * dx + dy * dy
      if (xx < 0 || xx >= size || distance >= bestDistance || !wall[yy * size + xx]) {
        continue
      }
      best = { x: xx, y: yy }
      bestDistance = distance
    }
  }
  return best
}
