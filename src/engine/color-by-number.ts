import { rgbToHex } from "./color.ts"
import { toLinear } from "./oklab.ts"
import type { Point, Rgb } from "../domain/coloring.ts"

export interface AreaLayout {
  readonly size: number
  readonly labels: Int32Array
  readonly depth: Uint16Array
  readonly count: number
  readonly pixels: ReadonlyArray<number>
  readonly points: ReadonlyArray<Point>
  readonly radii: ReadonlyArray<number>
}

export interface AreaSize {
  readonly pixels: number
  readonly radius: number
}

export interface SizeLimits {
  readonly minPixels: number
  readonly minRadius: number
}

export interface PaletteOptions extends SizeLimits {
  readonly maxColors: number
  readonly mergeDistance: number
  readonly whiteLightness: number
  readonly whiteChroma: number
}

export interface NumberPlan {
  readonly palette: ReadonlyArray<string>
  readonly numbers: ReadonlyArray<number | null>
}

const Straight = 3
const Diagonal = 4

export const findAreas = (wall: Uint8Array, size: number): AreaLayout => {
  const total = size * size
  const labels = new Int32Array(total).fill(-1)
  const pixels: Array<number> = []
  const stack = new Int32Array(total)
  for (let start = 0; start < total; start++) {
    if (wall[start] || labels[start] !== -1) {
      continue
    }
    const id = pixels.length
    let top = 0
    let count = 0
    stack[top++] = start
    labels[start] = id
    while (top > 0) {
      const i = stack[--top] ?? 0
      count++
      const x = i % size
      if (x > 0 && !wall[i - 1] && labels[i - 1] === -1) {
        labels[i - 1] = id
        stack[top++] = i - 1
      }
      if (x < size - 1 && !wall[i + 1] && labels[i + 1] === -1) {
        labels[i + 1] = id
        stack[top++] = i + 1
      }
      if (i >= size && !wall[i - size] && labels[i - size] === -1) {
        labels[i - size] = id
        stack[top++] = i - size
      }
      if (i < total - size && !wall[i + size] && labels[i + size] === -1) {
        labels[i + size] = id
        stack[top++] = i + size
      }
    }
    pixels.push(count)
  }
  const depth = depthInside(labels, size)
  const best = pixels.map(() => -1)
  for (let i = 0; i < total; i++) {
    const id = labels[i] ?? -1
    if (id < 0) {
      continue
    }
    const current = best[id] ?? -1
    if (current < 0 || (depth[i] ?? 0) > (depth[current] ?? 0)) {
      best[id] = i
    }
  }
  return {
    size,
    labels,
    depth,
    count: pixels.length,
    pixels,
    points: best.map((i) => ({ x: (i % size) + 0.5, y: Math.floor(i / size) + 0.5 })),
    radii: best.map((i) => (depth[i] ?? 0) / Straight)
  }
}

const depthInside = (labels: Int32Array, size: number): Uint16Array => {
  const depth = new Uint16Array(labels.length)
  const far = 65_000
  for (let i = 0; i < labels.length; i++) {
    depth[i] = (labels[i] ?? -1) < 0 ? 0 : far
  }
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= size || y >= size ? 0 : (depth[y * size + x] ?? 0)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      if (depth[i] === 0) {
        continue
      }
      depth[i] = Math.min(
        depth[i] ?? 0,
        at(x - 1, y) + Straight,
        at(x, y - 1) + Straight,
        at(x - 1, y - 1) + Diagonal,
        at(x + 1, y - 1) + Diagonal
      )
    }
  }
  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x
      if (depth[i] === 0) {
        continue
      }
      depth[i] = Math.min(
        depth[i] ?? 0,
        at(x + 1, y) + Straight,
        at(x, y + 1) + Straight,
        at(x + 1, y + 1) + Diagonal,
        at(x - 1, y + 1) + Diagonal
      )
    }
  }
  return depth
}

export const nearestArea = (labels: Int32Array, size: number, include: (id: number) => boolean): Int32Array => {
  const total = labels.length
  const nearest = new Int32Array(total).fill(-1)
  let frontier = new Int32Array(total)
  let length = 0
  for (let i = 0; i < total; i++) {
    const id = labels[i] ?? -1
    if (id >= 0 && include(id)) {
      nearest[i] = id
      frontier[length++] = i
    }
  }
  let next = new Int32Array(total)
  while (length > 0) {
    let count = 0
    for (let k = 0; k < length; k++) {
      const i = frontier[k] ?? 0
      const id = nearest[i] ?? -1
      const x = i % size
      if (x > 0 && nearest[i - 1] === -1) {
        nearest[i - 1] = id
        next[count++] = i - 1
      }
      if (x < size - 1 && nearest[i + 1] === -1) {
        nearest[i + 1] = id
        next[count++] = i + 1
      }
      if (i >= size && nearest[i - size] === -1) {
        nearest[i - size] = id
        next[count++] = i - size
      }
      if (i < total - size && nearest[i + size] === -1) {
        nearest[i + size] = id
        next[count++] = i + size
      }
    }
    const swap = frontier
    frontier = next
    next = swap
    length = count
  }
  return nearest
}

export const areaAt = (layout: AreaLayout, x: number, y: number, radius: number): number => {
  const { size, labels } = layout
  const cx = Math.max(0, Math.min(size - 1, Math.floor(x)))
  const cy = Math.max(0, Math.min(size - 1, Math.floor(y)))
  for (let r = 0; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) {
          continue
        }
        const xx = cx + dx
        const yy = cy + dy
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) {
          continue
        }
        const id = labels[yy * size + xx] ?? -1
        if (id >= 0) {
          return id
        }
      }
    }
  }
  return -1
}

type Bucket = [number, number, number, number]

export const areaColors = (layout: AreaLayout, rgba: Uint8ClampedArray, minDepth: number): ReadonlyArray<Rgb> => {
  const { labels, depth, count } = layout
  const deep = Array.from({ length: count }, () => new Map<number, Bucket>())
  const shallow = Array.from({ length: count }, () => new Map<number, Bucket>())
  const threshold = minDepth * Straight
  for (let i = 0; i < labels.length; i++) {
    const id = labels[i] ?? -1
    const histogram = (depth[i] ?? 0) >= threshold ? deep[id] : shallow[id]
    if (histogram === undefined) {
      continue
    }
    const r = rgba[i * 4] ?? 0
    const g = rgba[i * 4 + 1] ?? 0
    const b = rgba[i * 4 + 2] ?? 0
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    const bucket = histogram.get(key)
    if (bucket) {
      bucket[0] += r
      bucket[1] += g
      bucket[2] += b
      bucket[3] += 1
    } else {
      histogram.set(key, [r, g, b, 1])
    }
  }
  return deep.map((histogram, id) => {
    const source = histogram.size > 0 ? histogram : (shallow[id] ?? histogram)
    let best: Bucket = [255, 255, 255, 0]
    for (const bucket of source.values()) {
      if (bucket[3] > best[3]) {
        best = bucket
      }
    }
    if (best[3] === 0) {
      return { r: 255, g: 255, b: 255 }
    }
    return {
      r: Math.round(best[0] / best[3]),
      g: Math.round(best[1] / best[3]),
      b: Math.round(best[2] / best[3])
    }
  })
}

const linear = (channel: number): number => toLinear(channel / 255)

const pivot = (t: number): number => (t > 216 / 24_389 ? Math.cbrt(t) : (t * 24_389) / 27 + 16 / 116)

interface Lab {
  readonly l: number
  readonly a: number
  readonly b: number
}

const toLab = (color: Rgb): Lab => {
  const r = linear(color.r)
  const g = linear(color.g)
  const b = linear(color.b)
  const x = pivot((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047)
  const y = pivot(r * 0.2126 + g * 0.7152 + b * 0.0722)
  const z = pivot((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883)
  return { l: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) }
}

const labDistance = (one: Lab, other: Lab): number => Math.hypot(one.l - other.l, one.a - other.a, one.b - other.b)

const isWhite = (color: Rgb, lightness: number, chroma: number): boolean => {
  const lab = toLab(color)
  return lab.l >= lightness && Math.hypot(lab.a, lab.b) <= chroma
}

export const isTappable = (area: AreaSize, limits: SizeLimits): boolean =>
  area.pixels >= limits.minPixels && area.radius >= limits.minRadius

interface Group {
  readonly members: Array<number>
  weight: number
  lab: Lab
  lead: number
  leadWeight: number
}

export interface ColorGroups {
  readonly colors: ReadonlyArray<Rgb>
  readonly groupOf: ReadonlyArray<number>
}

export const groupColors = (
  items: ReadonlyArray<{ readonly color: Rgb; readonly weight: number }>,
  maxColors: number,
  mergeDistance: number
): ColorGroups => {
  const groups: Array<Group> = items.map((item, index) => ({
    members: [index],
    weight: item.weight,
    lab: toLab(item.color),
    lead: index,
    leadWeight: item.weight
  }))
  while (groups.length > 1) {
    let pair: readonly [number, number] = [0, 1]
    let closest = Number.POSITIVE_INFINITY
    for (let i = 0; i < groups.length; i++) {
      const one = groups[i]
      if (one === undefined) {
        continue
      }
      for (let j = i + 1; j < groups.length; j++) {
        const other = groups[j]
        if (other === undefined) {
          continue
        }
        const distance = labDistance(one.lab, other.lab)
        if (distance < closest) {
          closest = distance
          pair = [i, j]
        }
      }
    }
    const keep = groups[pair[0]]
    const gone = groups[pair[1]]
    if ((groups.length <= maxColors && closest >= mergeDistance) || keep === undefined || gone === undefined) {
      break
    }
    const weight = keep.weight + gone.weight
    keep.lab = {
      l: (keep.lab.l * keep.weight + gone.lab.l * gone.weight) / weight,
      a: (keep.lab.a * keep.weight + gone.lab.a * gone.weight) / weight,
      b: (keep.lab.b * keep.weight + gone.lab.b * gone.weight) / weight
    }
    keep.weight = weight
    keep.members.push(...gone.members)
    if (gone.leadWeight > keep.leadWeight) {
      keep.lead = gone.lead
      keep.leadWeight = gone.leadWeight
    }
    groups.splice(pair[1], 1)
  }
  groups.sort((one, other) => other.weight - one.weight)
  const groupOf = items.map(() => 0)
  groups.forEach((group, index) => {
    for (const member of group.members) {
      groupOf[member] = index
    }
  })
  const colors = groups.flatMap((group) => {
    const item = items[group.lead]
    return item === undefined ? [] : [item.color]
  })
  return { colors, groupOf }
}

export const areasLeft = (
  numbers: ReadonlyArray<number | null>,
  filled: ReadonlyArray<number>,
  number: number
): number => numbers.filter((value, area) => value === number && !filled.includes(area)).length

export const nextUnfinished = (
  numbers: ReadonlyArray<number | null>,
  filled: ReadonlyArray<number>,
  colors: number,
  from: number
): number | null => {
  for (let step = 0; step < colors; step++) {
    const number = (from + step) % colors
    if (areasLeft(numbers, filled, number) > 0) {
      return number
    }
  }
  return null
}

export const isSolved = (numbers: ReadonlyArray<number | null>, filled: ReadonlyArray<number>): boolean =>
  numbers.every((number, area) => number === null || filled.includes(area))

export const planNumbers = (
  areas: ReadonlyArray<AreaSize & { readonly color: Rgb }>,
  options: PaletteOptions
): NumberPlan => {
  const numbered = areas.flatMap((area, index) =>
    isTappable(area, options) && !isWhite(area.color, options.whiteLightness, options.whiteChroma)
      ? [{ index, area }]
      : []
  )
  const { colors, groupOf } = groupColors(
    numbered.map(({ area }) => ({ color: area.color, weight: area.pixels })),
    options.maxColors,
    options.mergeDistance
  )
  const numbers: Array<number | null> = areas.map(() => null)
  numbered.forEach(({ index }, position) => {
    numbers[index] = groupOf[position] ?? null
  })
  return { palette: colors.map(rgbToHex), numbers }
}
