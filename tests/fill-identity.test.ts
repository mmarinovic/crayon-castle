import { expect, test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { regionAt, snapToOpen } from "../src/engine/flood-fill.ts"
import { buildLineLayer } from "../src/engine/line-layer.ts"
import type { LineLayer } from "../src/engine/line-layer.ts"
import { traceRegions } from "../src/engine/trace-regions.ts"
import { seededRandom } from "../src/engine/random.ts"

const digest = (hash: number, bytes: ArrayLike<number>): number => {
  let next = hash
  for (let index = 0; index < bytes.length; index++) {
    next = Math.imul(next ^ (bytes[index] ?? 0), 16_777_619) >>> 0
  }
  return next
}

const textBytes = (text: string): ArrayLike<number> => new TextEncoder().encode(text)

const scribble = (size: number, seed: number): Uint8ClampedArray => {
  const random = seededRandom(seed)
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  const ink = (x: number, y: number, grey: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) {
      return
    }
    const at = (Math.floor(y) * size + Math.floor(x)) * 4
    const value = Math.min(pixels[at] ?? 255, grey)
    pixels[at] = pixels[at + 1] = pixels[at + 2] = value
  }
  for (let ring = 0; ring < 6; ring++) {
    const cx = random() * size
    const cy = random() * size
    const radius = 4 + random() * size * 0.3
    const grey = random() < 0.3 ? 120 + Math.floor(random() * 100) : 0
    for (let step = 0; step < radius * 8; step++) {
      const angle = (step / (radius * 8)) * Math.PI * 2
      ink(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, grey)
      ink(cx + Math.cos(angle) * radius + 1, cy + Math.sin(angle) * radius, 160)
    }
  }
  for (let line = 0; line < 5; line++) {
    const x0 = random() * size
    const y0 = random() * size
    const x1 = random() * size
    const y1 = random() * size
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2
    for (let step = 0; step <= steps; step++) {
      ink(x0 + ((x1 - x0) * step) / steps, y0 + ((y1 - y0) * step) / steps, random() < 0.1 ? 200 : 0)
    }
  }
  return pixels
}

const fillDigest = (layer: LineLayer, seed: number): number => {
  const random = seededRandom(seed)
  let hash = 2_166_136_261
  for (const options of [{}, { snapRadius: 0, tuck: 0 }, { snapRadius: 3, tuck: 1 }, { snapRadius: 20, tuck: 5 }]) {
    for (let tap = 0; tap < 24; tap++) {
      const x = random() * layer.size * 1.1 - layer.size * 0.05
      const y = random() * layer.size * 1.1 - layer.size * 0.05
      const mask = regionAt(layer, x, y, options)
      hash = mask === null ? digest(hash, [7, 7, 7]) : digest(hash, mask)
      const px = Math.max(0, Math.min(layer.size - 1, Math.floor(x)))
      const py = Math.max(0, Math.min(layer.size - 1, Math.floor(y)))
      hash = digest(hash, textBytes(String(snapToOpen(layer, px, py, options.snapRadius ?? 8))))
    }
  }
  return hash
}

const photo = (side: number, seed: number): Uint8ClampedArray => {
  const random = seededRandom(seed)
  const blobs = Array.from({ length: 9 }, () => ({
    x: random() * side,
    y: random() * side,
    r: 4 + random() * side * 0.35,
    color: [random() * 255, random() * 255, random() * 255] as const
  }))
  const pixels = new Uint8ClampedArray(side * side * 4)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const blob = [...blobs]
        .reverse()
        .find((candidate) => (x - candidate.x) ** 2 + (y - candidate.y) ** 2 < candidate.r ** 2)
      const [r, g, b] = blob?.color ?? [250, 250, 250]
      const noise = random() < 0.04 ? 60 : 0
      pixels.set([r + noise, g - noise, b, 255], (y * side + x) * 4)
    }
  }
  return pixels
}

test("flood fill gives the same masks as before", () => {
  const results = [
    [61, 1],
    [128, 2],
    [257, 3]
  ].map(([size, seed]) => fillDigest(buildLineLayer(scribble(size!, seed!), size!, { r: 0, g: 0, b: 0 }).layer, seed!))
  expect(results).toEqual([1_581_369_328, 3_888_235_088, 3_818_443_598])
})

test("tracing gives the same outlines as before", () => {
  const results = [
    [70, 11, 4, 30, 1],
    [120, 12, 6, 60, 2],
    [96, 13, 3, 10, 0]
  ].map(([side, seed, colors, minRegion, blurRadius]) =>
    digest(
      2_166_136_261,
      textBytes(
        traceRegions(photo(side!, seed!), side!, {
          ...AppConfig.tracing,
          colors: colors!,
          minRegion: minRegion!,
          blurRadius: blurRadius!
        })
      )
    )
  )
  expect(results).toEqual([2_202_185_793, 3_698_608_823, 917_239_904])
})
