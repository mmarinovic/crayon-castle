import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"
import { hexToRgb } from "./color.ts"
import type { Rgb } from "../domain/coloring.ts"

interface RegionStats {
  readonly id: number
  readonly area: number
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
  readonly cx: number
  readonly cy: number
}

export interface RegionMap {
  readonly size: number
  readonly labels: Int32Array
  readonly regions: ReadonlyArray<RegionStats>
}

export interface DifferenceSpot {
  readonly kind: "recolor" | "sticker"
  readonly x: number
  readonly y: number
  readonly radius: number
}

interface Recolor {
  readonly region: number
  readonly color: string
}

interface StickerChange {
  readonly x: number
  readonly y: number
  readonly side: "left" | "right"
  readonly sticker: number
}

export interface DifferencePlan {
  readonly recolors: ReadonlyArray<Recolor>
  readonly sticker: StickerChange | null
  readonly spots: ReadonlyArray<DifferenceSpot>
}

export interface DifferenceRules {
  readonly count: number
  readonly minArea: number
  readonly maxArea: number
  readonly minSide: number
  readonly minGap: number
  readonly darkLimit: number
  readonly minColorDistance: number
  readonly spotPadding: number
  readonly minRadius: number
  readonly stickerSize: number
  readonly stickerCount: number
}

export const labelRegions = (wall: Uint8Array, size: number): RegionMap => {
  const labels = new Int32Array(size * size)
  const stack = new Int32Array(size * size)
  const regions: Array<RegionStats> = []
  for (let start = 0; start < size * size; start++) {
    if (wall[start] || labels[start]) {
      continue
    }
    const id = regions.length + 1
    let sp = 0
    stack[sp++] = start
    labels[start] = id
    let area = 0
    let minX = size
    let minY = size
    let maxX = 0
    let maxY = 0
    let sumX = 0
    let sumY = 0
    while (sp > 0) {
      const index = stack[--sp] ?? 0
      const x = index % size
      const y = (index - x) / size
      area++
      sumX += x
      sumY += y
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
      const visit = (next: number) => {
        if (!wall[next] && !labels[next]) {
          labels[next] = id
          stack[sp++] = next
        }
      }
      if (x > 0) {
        visit(index - 1)
      }
      if (x < size - 1) {
        visit(index + 1)
      }
      if (y > 0) {
        visit(index - size)
      }
      if (y < size - 1) {
        visit(index + size)
      }
    }
    regions.push({ id, area, minX, minY, maxX, maxY, cx: sumX / area, cy: sumY / area })
  }
  return { size, labels, regions }
}

export const meanColors = (map: RegionMap, pixels: Uint8ClampedArray): ReadonlyArray<Rgb> => {
  const sums = new Float64Array((map.regions.length + 1) * 3)
  const counts = new Float64Array(map.regions.length + 1)
  for (let index = 0; index < map.labels.length; index++) {
    const id = map.labels[index] ?? 0
    if (id === 0) {
      continue
    }
    counts[id] = (counts[id] ?? 0) + 1
    sums[id * 3] = (sums[id * 3] ?? 0) + (pixels[index * 4] ?? 0)
    sums[id * 3 + 1] = (sums[id * 3 + 1] ?? 0) + (pixels[index * 4 + 1] ?? 0)
    sums[id * 3 + 2] = (sums[id * 3 + 2] ?? 0) + (pixels[index * 4 + 2] ?? 0)
  }
  return map.regions.map(({ id }) => {
    const count = Math.max(1, counts[id] ?? 1)
    return { r: (sums[id * 3] ?? 0) / count, g: (sums[id * 3 + 1] ?? 0) / count, b: (sums[id * 3 + 2] ?? 0) / count }
  })
}

export const rgbDistance = (one: Rgb, other: Rgb): number =>
  Math.hypot(one.r - other.r, one.g - other.g, one.b - other.b)

const brightness = (color: Rgb): number => (color.r + color.g + color.b) / 3

export const pickRecolor = (
  original: Rgb,
  palette: ReadonlyArray<string>,
  random: Random,
  minDistance: number
): string => {
  const ranked = [...palette].sort((a, b) => rgbDistance(hexToRgb(b), original) - rgbDistance(hexToRgb(a), original))
  const far = ranked.filter((hex) => rgbDistance(hexToRgb(hex), original) >= minDistance).slice(0, 4)
  const pool = far.length > 0 ? far : ranked.slice(0, 1)
  return pool[Math.floor(random() * pool.length)] ?? "#000"
}

const spotOf = (region: RegionStats, rules: DifferenceRules): DifferenceSpot => ({
  kind: "recolor",
  x: (region.minX + region.maxX + 1) / 2,
  y: (region.minY + region.maxY + 1) / 2,
  radius: Math.max(
    rules.minRadius,
    Math.max(region.maxX - region.minX + 1, region.maxY - region.minY + 1) / 2 + rules.spotPadding
  )
})

const touchesEdge = (region: RegionStats, size: number): boolean =>
  region.minX <= 1 || region.minY <= 1 || region.maxX >= size - 2 || region.maxY >= size - 2

const isCandidate = (
  region: RegionStats,
  color: Rgb | undefined,
  rules: DifferenceRules,
  size: number,
  allowEdge: boolean
): boolean =>
  color !== undefined &&
  (allowEdge || !touchesEdge(region, size)) &&
  region.area >= rules.minArea &&
  region.area <= rules.maxArea &&
  region.maxX - region.minX + 1 >= rules.minSide &&
  region.maxY - region.minY + 1 >= rules.minSide &&
  brightness(color) > rules.darkLimit

const apart = (a: { readonly x: number; readonly y: number }, b: DifferenceSpot, gap: number): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y) >= gap

export const findOpenSpot = (
  map: RegionMap,
  side: number,
  avoid: ReadonlyArray<DifferenceSpot>,
  gap: number,
  random: Random
): { readonly x: number; readonly y: number } | null => {
  const { size, labels } = map
  const half = Math.ceil(side / 2)
  const step = Math.max(4, Math.floor(side / 3))
  const sample = Math.max(2, Math.floor(side / 8))
  const open: Array<{ readonly x: number; readonly y: number }> = []
  for (let y = half; y < size - half; y += step) {
    for (let x = half; x < size - half; x += step) {
      const id = labels[y * size + x]
      if (!id) {
        continue
      }
      let clear = true
      for (let dy = -half; dy <= half && clear; dy += sample) {
        for (let dx = -half; dx <= half && clear; dx += sample) {
          clear = labels[(y + dy) * size + (x + dx)] === id
        }
      }
      if (clear && avoid.every((spot) => apart({ x, y }, spot, gap + spot.radius / 2))) {
        open.push({ x, y })
      }
    }
  }
  return open.length === 0 ? null : (open[Math.floor(random() * open.length)] ?? null)
}

const chooseRegions = (
  map: RegionMap,
  colors: ReadonlyArray<Rgb>,
  rules: DifferenceRules,
  wanted: number,
  gap: number,
  allowEdge: boolean,
  random: Random
): ReadonlyArray<RegionStats> => {
  const candidates = shuffle(
    map.regions.filter((region, index) => isCandidate(region, colors[index], rules, map.size, allowEdge)),
    random
  )
  const chosen: Array<RegionStats> = []
  for (const region of candidates) {
    if (chosen.length >= wanted) {
      break
    }
    const spot = spotOf(region, rules)
    if (chosen.every((other) => apart(spot, spotOf(other, rules), gap))) {
      chosen.push(region)
    }
  }
  return chosen
}

export const planDifferences = (
  map: RegionMap,
  colors: ReadonlyArray<Rgb>,
  palette: ReadonlyArray<string>,
  rules: DifferenceRules,
  random: Random
): DifferencePlan => {
  const withSticker = rules.stickerCount > 0 && rules.count >= 3
  let regions: ReadonlyArray<RegionStats> = []
  for (const [factor, allowEdge] of [
    [1, false],
    [0.7, false],
    [1, true],
    [0.45, true],
    [0.25, true]
  ] as const) {
    const attempt = chooseRegions(map, colors, rules, rules.count, rules.minGap * factor, allowEdge, random)
    if (attempt.length > regions.length) {
      regions = attempt
    }
    if (regions.length >= rules.count) {
      break
    }
  }
  const full = regions.length >= rules.count
  const kept = full && withSticker ? regions.slice(0, rules.count - 1) : regions
  const spot = withSticker
    ? findOpenSpot(
        map,
        rules.stickerSize,
        kept.map((region) => spotOf(region, rules)),
        rules.minGap / 2,
        random
      )
    : null
  const chosen = spot === null ? regions : kept
  const recolors = chosen.map((region) => ({
    region: region.id,
    color: pickRecolor(colors[region.id - 1] ?? { r: 255, g: 255, b: 255 }, palette, random, rules.minColorDistance)
  }))
  const spots = chosen.map((region) => spotOf(region, rules))
  const sticker =
    spot === null
      ? null
      : {
          x: spot.x,
          y: spot.y,
          side: random() < 0.5 ? ("left" as const) : ("right" as const),
          sticker: Math.floor(random() * rules.stickerCount)
        }
  const stickerSpot: ReadonlyArray<DifferenceSpot> =
    sticker === null
      ? []
      : [
          {
            kind: "sticker",
            x: sticker.x,
            y: sticker.y,
            radius: Math.max(rules.minRadius, rules.stickerSize / 2 + rules.spotPadding)
          }
        ]
  return { recolors, sticker, spots: [...spots, ...stickerSpot] }
}

export const hitDifference = (
  spots: ReadonlyArray<DifferenceSpot>,
  found: ReadonlyArray<number>,
  x: number,
  y: number,
  slop: number
): number => {
  let best = -1
  let bestDistance = Number.POSITIVE_INFINITY
  spots.forEach((spot, index) => {
    const distance = Math.hypot(spot.x - x, spot.y - y)
    if (!found.includes(index) && distance <= spot.radius + slop && distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  })
  return best
}

export const nextHint = (spots: ReadonlyArray<DifferenceSpot>, found: ReadonlyArray<number>): number =>
  spots.findIndex((_, index) => !found.includes(index))

export const matchRegions = (small: RegionMap, large: RegionMap, ids: ReadonlyArray<number>): Map<number, number> => {
  const wanted = new Set(ids)
  const votes = new Map<number, Map<number, number>>()
  const scale = large.size / small.size
  for (let index = 0; index < small.labels.length; index++) {
    const id = small.labels[index] ?? 0
    if (!wanted.has(id)) {
      continue
    }
    const x = Math.min(large.size - 1, Math.floor(((index % small.size) + 0.5) * scale))
    const y = Math.min(large.size - 1, Math.floor((Math.floor(index / small.size) + 0.5) * scale))
    const target = large.labels[y * large.size + x] ?? 0
    if (target === 0) {
      continue
    }
    const tally = votes.get(id) ?? new Map<number, number>()
    tally.set(target, (tally.get(target) ?? 0) + 1)
    votes.set(id, tally)
  }
  const matched = new Map<number, number>()
  for (const [id, tally] of votes) {
    const most = Math.max(...tally.values())
    for (const [target, count] of tally) {
      if (count * 4 >= most) {
        matched.set(target, id)
      }
    }
  }
  return matched
}
