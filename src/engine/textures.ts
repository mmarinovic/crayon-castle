import { AppConfig } from "../config.ts"
import type { MagicFinish, Rgba } from "../domain/coloring.ts"

export interface Texture {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray<ArrayBuffer>
}

export const lighten = (c: Rgba, t: number): Rgba => ({
  r: Math.round(c.r + (255 - c.r) * t),
  g: Math.round(c.g + (255 - c.g) * t),
  b: Math.round(c.b + (255 - c.b) * t),
  a: c.a
})

export function hslToRgba(h: number, s: number, l: number): Rgba {
  const k = (n: number) => (n + h * 12) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255), a: 255 }
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d_2b_79_f5) >>> 0
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296
  }
}

function tile(width: number, height: number, pixel: (x: number, y: number) => Rgba): Texture {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = pixel(x, y)
      const j = (y * width + x) * 4
      data[j] = c.r
      data[j + 1] = c.g
      data[j + 2] = c.b
      data[j + 3] = c.a
    }
  }
  return { width, height, data }
}

const RAINBOW_PERIOD = AppConfig.rainbowPeriod
const RAINBOW = Array.from({ length: RAINBOW_PERIOD }, (_, i) => hslToRgba(i / RAINBOW_PERIOD, 0.85, 0.6))

const OMBRE_PERIOD = AppConfig.ombrePeriod
const NEON_PERIOD = AppConfig.neonPeriod
const NEON_FALLBACK: Rgba = { r: 255, g: 47, b: 185, a: 255 }

const saturate = (color: Rgba): Rgba => {
  const high = Math.max(color.r, color.g, color.b)
  const low = Math.min(color.r, color.g, color.b)
  if (high === low) {
    return NEON_FALLBACK
  }
  const stretch = (value: number) => Math.round(((value - low) / (high - low)) * 255)
  return { r: stretch(color.r), g: stretch(color.g), b: stretch(color.b), a: color.a }
}

const insideHeart = (x: number, y: number): boolean => (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0

const starPolygon = (cx: number, cy: number, outer: number, inner: number): ReadonlyArray<readonly [number, number]> =>
  Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? inner : outer
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)] as const
  })

const STAR_TILE = starPolygon(20, 21, 13, 5.5)

const insidePolygon = (x: number, y: number, polygon: ReadonlyArray<readonly [number, number]>): boolean => {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!
    const [xj, yj] = polygon[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

export function makeTexture(finish: MagicFinish, base: Rgba): Texture {
  switch (finish) {
    case "rainbow":
      return tile(RAINBOW_PERIOD, RAINBOW_PERIOD, (x, y) => RAINBOW[(x + y) % RAINBOW_PERIOD]!)
    case "stripes": {
      const light = lighten(base, 0.6)
      return tile(32, 32, (x, y) => ((x + y) % 32 < 16 ? base : light))
    }
    case "dots": {
      const light = lighten(base, 0.7)
      return tile(40, 40, (x, y) => {
        const d1 = (x - 10) ** 2 + (y - 10) ** 2
        const d2 = (x - 30) ** 2 + (y - 30) ** 2
        return d1 < 36 || d2 < 36 ? base : light
      })
    }
    case "checks": {
      const light = lighten(base, 0.65)
      return tile(32, 32, (x, y) => ((Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0 ? base : light))
    }
    case "neon": {
      const vivid = saturate(base)
      return tile(1, NEON_PERIOD, (_, y) =>
        lighten(vivid, Math.max(0, Math.cos((2 * Math.PI * y) / NEON_PERIOD)) ** 6 * 0.7)
      )
    }
    case "ombre":
      return tile(1, OMBRE_PERIOD, (_, y) =>
        lighten(base, ((1 - Math.cos((2 * Math.PI * y) / OMBRE_PERIOD)) / 2) * 0.75)
      )
    case "hearts": {
      const light = lighten(base, 0.72)
      return tile(40, 40, (x, y) => (insideHeart((x - 20) / 12, (20 - y) / 12) ? base : light))
    }
    case "stars": {
      const light = lighten(base, 0.72)
      return tile(40, 40, (x, y) => (insidePolygon(x + 0.5, y + 0.5, STAR_TILE) ? base : light))
    }
    case "glitter": {
      const rand = mulberry32(7)
      const sparkle = { r: 255, g: 255, b: 255, a: 255 }
      const px: Array<Rgba> = []
      for (let i = 0; i < 64 * 64; i++) {
        const roll = rand()
        if (roll < 0.03) {
          px.push(sparkle)
        } else if (roll < 0.1) {
          px.push(lighten(base, 0.45))
        } else {
          const shade = 1 - rand() * 0.18
          px.push({
            r: Math.round(base.r * shade),
            g: Math.round(base.g * shade),
            b: Math.round(base.b * shade),
            a: 255
          })
        }
      }
      return tile(64, 64, (x, y) => px[y * 64 + x]!)
    }
  }
}

export function sampleTexture(t: Texture, x: number, y: number): Rgba {
  const j = ((y % t.height) * t.width + (x % t.width)) * 4
  return { r: t.data[j]!, g: t.data[j + 1]!, b: t.data[j + 2]!, a: t.data[j + 3]! }
}
