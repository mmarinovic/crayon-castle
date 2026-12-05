import { clamp } from "./geometry.ts"
export interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

const Far = 1e20

export const alphaChannel = (rgba: ArrayLike<number>): Uint8ClampedArray => {
  const alpha = new Uint8ClampedArray(Math.floor(rgba.length / 4))
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = rgba[i * 4 + 3] ?? 0
  }
  return alpha
}

export const alphaBounds = (alpha: ArrayLike<number>, width: number, height: number, threshold = 0): Bounds | null => {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((alpha[y * width + x] ?? 0) > threshold) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

export const fitCentered = (width: number, height: number, size: number, padding: number): Bounds => {
  const room = Math.max(1, size - padding * 2)
  const scale = room / Math.max(width, height, 1)
  const fittedWidth = width * scale
  const fittedHeight = height * scale
  return { x: (size - fittedWidth) / 2, y: (size - fittedHeight) / 2, width: fittedWidth, height: fittedHeight }
}

const intersection = (f: Float64Array, q: number, vk: number): number =>
  ((f[q] ?? 0) + q * q - ((f[vk] ?? 0) + vk * vk)) / (2 * q - 2 * vk)

const distance1d = (f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array): void => {
  let k = 0
  v[0] = 0
  z[0] = -Far
  z[1] = Far
  for (let q = 1; q < n; q++) {
    let s = intersection(f, q, v[k] ?? 0)
    while (s <= (z[k] ?? -Far)) {
      k--
      s = intersection(f, q, v[k] ?? 0)
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Far
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while ((z[k + 1] ?? Far) < q) {
      k++
    }
    const vk = v[k] ?? 0
    out[q] = (q - vk) * (q - vk) + (f[vk] ?? 0)
  }
}

export const squaredDistances = (
  alpha: ArrayLike<number>,
  width: number,
  height: number,
  threshold = 0
): Float64Array => {
  const grid = new Float64Array(width * height)
  for (let i = 0; i < grid.length; i++) {
    grid[i] = (alpha[i] ?? 0) > threshold ? 0 : Far
  }
  const longest = Math.max(width, height)
  const f = new Float64Array(longest)
  const out = new Float64Array(longest)
  const v = new Int32Array(longest)
  const z = new Float64Array(longest + 1)
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      f[y] = grid[y * width + x] ?? Far
    }
    distance1d(f, height, out, v, z)
    for (let y = 0; y < height; y++) {
      grid[y * width + x] = out[y] ?? Far
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      f[x] = grid[y * width + x] ?? Far
    }
    distance1d(f, width, out, v, z)
    for (let x = 0; x < width; x++) {
      grid[y * width + x] = out[x] ?? Far
    }
  }
  return grid
}

export const dilateAlpha = (
  alpha: ArrayLike<number>,
  width: number,
  height: number,
  radius: number,
  threshold = 0
): Uint8ClampedArray => {
  const distances = squaredDistances(alpha, width, height, threshold)
  const grown = new Uint8ClampedArray(width * height)
  for (let i = 0; i < grown.length; i++) {
    const coverage = radius + 0.5 - Math.sqrt(distances[i] ?? Far)
    grown[i] = Math.max(alpha[i] ?? 0, Math.round(clamp(coverage, 0, 1) * 255))
  }
  return grown
}

export interface SheetOptions {
  readonly width: number
  readonly height: number
  readonly margin: number
  readonly gap: number
  readonly columns: number
}

export const stickerSheetLayout = (options: SheetOptions): ReadonlyArray<Bounds> => {
  const columns = Math.max(1, Math.floor(options.columns))
  const cell = (options.width - options.margin * 2 - options.gap * (columns - 1)) / columns
  if (cell <= 0) {
    return []
  }
  const rows = Math.max(0, Math.floor((options.height - options.margin * 2 + options.gap) / (cell + options.gap)))
  const used = rows * cell + Math.max(0, rows - 1) * options.gap
  const top = (options.height - used) / 2
  return Array.from({ length: rows * columns }, (_, index) => ({
    x: options.margin + (index % columns) * (cell + options.gap),
    y: top + Math.floor(index / columns) * (cell + options.gap),
    width: cell,
    height: cell
  }))
}

export const sheetPick = <A>(items: ReadonlyArray<A>, cells: number): ReadonlyArray<A> =>
  items.length === 0
    ? []
    : Array.from({ length: Math.ceil(cells / items.length) }, () => items)
        .flatMap((round) => round)
        .slice(0, cells)
