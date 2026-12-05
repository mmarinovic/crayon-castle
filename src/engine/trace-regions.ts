import { NeighbourCount, neighbourAt } from "./grid.ts"
import { clamp } from "./geometry.ts"

export interface TraceOptions {
  readonly colors: number
  readonly minRegion: number
  readonly blurRadius: number
  readonly simplify: number
  readonly smoothing: number
  readonly cleanup: number
  readonly minThickness: number
  readonly outputSize: number
}

interface Vertex {
  readonly x: number
  readonly y: number
}

const blurChannel = (source: Float32Array, side: number, radius: number): Float32Array => {
  const span = radius * 2 + 1
  const horizontal = new Float32Array(source.length)
  const result = new Float32Array(source.length)
  const toPixel = (value: number) => clamp(value, 0, side - 1)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      let total = 0
      for (let k = -radius; k <= radius; k++) {
        total += source[y * side + toPixel(x + k)] ?? 0
      }
      horizontal[y * side + x] = total / span
    }
  }
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      let total = 0
      for (let k = -radius; k <= radius; k++) {
        total += horizontal[toPixel(y + k) * side + x] ?? 0
      }
      result[y * side + x] = total / span
    }
  }
  return result
}

type Planes = readonly [Float32Array, Float32Array, Float32Array]

const smoothColors = (pixels: Uint8ClampedArray, side: number, radius: number): Planes => {
  const smooth = (channel: number): Float32Array => {
    const plane = new Float32Array(side * side)
    for (let i = 0; i < plane.length; i++) {
      plane[i] = pixels[i * 4 + channel] ?? 255
    }
    return blurChannel(blurChannel(plane, side, radius), side, radius)
  }
  return [smooth(0), smooth(1), smooth(2)]
}

const quantize = (planes: Planes, count: number): Int32Array => {
  const [red, green, blue] = planes
  const total = red.length
  const brightness = (i: number): number => (red[i] ?? 0) + (green[i] ?? 0) + (blue[i] ?? 0)
  const order = Array.from({ length: total }, (_, i) => i).sort((a, b) => brightness(a) - brightness(b))
  const centers = Array.from({ length: count }, (_, k): [number, number, number] => {
    const i = order[Math.floor(((k + 0.5) * total) / count)] ?? 0
    return [red[i] ?? 0, green[i] ?? 0, blue[i] ?? 0]
  })
  const labels = new Int32Array(total)
  for (let round = 0; round < 8; round++) {
    const sums = centers.map((): [number, number, number, number] => [0, 0, 0, 0])
    for (let i = 0; i < total; i++) {
      const r = red[i] ?? 0
      const g = green[i] ?? 0
      const b = blue[i] ?? 0
      let best = 0
      let bestDistance = Number.POSITIVE_INFINITY
      for (let k = 0; k < count; k++) {
        const center = centers[k]
        if (center === undefined) {
          continue
        }
        const distance = (r - center[0]) ** 2 + (g - center[1]) ** 2 + (b - center[2]) ** 2
        if (distance < bestDistance) {
          bestDistance = distance
          best = k
        }
      }
      labels[i] = best
      const sum = sums[best]
      if (sum !== undefined) {
        sum[0] += r
        sum[1] += g
        sum[2] += b
        sum[3] += 1
      }
    }
    sums.forEach((sum, k) => {
      if (sum[3] > 0) {
        centers[k] = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]]
      }
    })
  }
  return labels
}

const majority = (labels: Int32Array, side: number, count: number, passes: number): Int32Array => {
  let current = labels
  for (let pass = 0; pass < passes; pass++) {
    const next = new Int32Array(current.length)
    const votes = new Int32Array(count)
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        votes.fill(0)
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const yy = clamp(y + dy, 0, side - 1)
            const xx = clamp(x + dx, 0, side - 1)
            const label = current[yy * side + xx] ?? 0
            votes[label] = (votes[label] ?? 0) + 1
          }
        }
        let best = current[y * side + x] ?? 0
        for (let k = 0; k < count; k++) {
          if ((votes[k] ?? 0) > (votes[best] ?? 0)) {
            best = k
          }
        }
        next[y * side + x] = best
      }
    }
    current = next
  }
  return current
}

interface Components {
  readonly ids: Int32Array
  readonly sizes: Array<number>
}

const components = (labels: Int32Array, side: number): Components => {
  const ids = new Int32Array(labels.length).fill(-1)
  const sizes: Array<number> = []
  const stack = new Int32Array(labels.length)
  for (let start = 0; start < labels.length; start++) {
    if (ids[start] !== -1) {
      continue
    }
    const id = sizes.length
    let top = 0
    let size = 0
    stack[top++] = start
    ids[start] = id
    while (top > 0) {
      const i = stack[--top] ?? 0
      size++
      for (let at = 0; at < NeighbourCount; at++) {
        const n = neighbourAt(i, side, at)
        if (n >= 0 && ids[n] === -1 && labels[n] === labels[start]) {
          ids[n] = id
          stack[top++] = n
        }
      }
    }
    sizes.push(size)
  }
  return { ids, sizes }
}

const perimeters = (ids: Int32Array, side: number, count: number): Array<number> => {
  const result = Array.from({ length: count }, () => 0)
  for (let i = 0; i < ids.length; i++) {
    for (let at = 0; at < NeighbourCount; at++) {
      const n = neighbourAt(i, side, at)
      const id = ids[i] ?? 0
      if (n >= 0 && ids[n] !== id) {
        result[id] = (result[id] ?? 0) + 1
        break
      }
    }
  }
  return result
}

const mergeSmallRegions = (labels: Int32Array, side: number, minRegion: number, minThickness: number): Int32Array => {
  let current = labels
  for (let pass = 0; pass < 8; pass++) {
    const { ids, sizes } = components(current, side)
    const edges = perimeters(ids, side, sizes.length)
    const small = sizes.map((size, id) => size < minRegion || size < (edges[id] ?? 0) * minThickness)
    if (!small.some(Boolean)) {
      return ids
    }
    const borders = new Map<number, Map<number, number>>()
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? 0
      if (!small[id]) {
        continue
      }
      for (let at = 0; at < NeighbourCount; at++) {
        const n = neighbourAt(i, side, at)
        if (n < 0) {
          continue
        }
        const other = ids[n] ?? 0
        if (other === id) {
          continue
        }
        const counts = borders.get(id) ?? new Map<number, number>()
        counts.set(other, (counts.get(other) ?? 0) + (small[other] ? 0.1 : 1))
        borders.set(id, counts)
      }
    }
    const target = new Map<number, number>()
    for (const [id, counts] of borders) {
      let best = id
      let bestCount = -1
      for (const [other, count] of counts) {
        if (count > bestCount) {
          bestCount = count
          best = other
        }
      }
      target.set(id, best)
    }
    const next = new Int32Array(ids.length)
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? 0
      next[i] = target.get(id) ?? id
    }
    current = next
  }
  return components(current, side).ids
}

const key = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)

const boundaryChains = (
  regions: Int32Array,
  side: number
): ReadonlyArray<{ points: Array<Vertex>; closed: boolean }> => {
  const stride = side + 1
  const adjacency = new Map<number, Array<number>>()
  const link = (a: number, b: number) => {
    const fromA = adjacency.get(a) ?? []
    fromA.push(b)
    adjacency.set(a, fromA)
    const fromB = adjacency.get(b) ?? []
    fromB.push(a)
    adjacency.set(b, fromB)
  }
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const here = regions[y * side + x]
      if (x < side - 1 && regions[y * side + x + 1] !== here) {
        link(y * stride + x + 1, (y + 1) * stride + x + 1)
      }
      if (y < side - 1 && regions[(y + 1) * side + x] !== here) {
        link((y + 1) * stride + x, (y + 1) * stride + x + 1)
      }
    }
  }
  const toVertex = (v: number): Vertex => ({ x: v % stride, y: Math.floor(v / stride) })
  const used = new Set<string>()
  const chains: Array<{ points: Array<Vertex>; closed: boolean }> = []

  const walk = (start: number, next: number) => {
    const points = [toVertex(start)]
    let previous = start
    let current = next
    used.add(key(start, next))
    while (true) {
      points.push(toVertex(current))
      const options = adjacency.get(current)
      if (options === undefined || options.length !== 2 || current === start) {
        break
      }
      const following = options[0] === previous ? options[1] : options[0]
      if (following === undefined || used.has(key(current, following))) {
        break
      }
      used.add(key(current, following))
      previous = current
      current = following
    }
    chains.push({ points, closed: current === start })
  }

  for (const [vertex, links] of adjacency) {
    if (links.length === 2) {
      continue
    }
    for (const next of links) {
      if (!used.has(key(vertex, next))) {
        walk(vertex, next)
      }
    }
  }
  for (const [vertex, links] of adjacency) {
    for (const next of links) {
      if (!used.has(key(vertex, next))) {
        walk(vertex, next)
      }
    }
  }
  return chains
}

const distanceToSegment = (p: Vertex, a: Vertex, b: Vertex): number => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  if (length === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y)
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / length, 0, 1)
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

const simplify = (points: ReadonlyArray<Vertex>, tolerance: number): Array<Vertex> => {
  const first = points[0]
  const last = points.at(-1)
  if (points.length < 3 || first === undefined || last === undefined) {
    return [...points]
  }
  let index = 0
  let farthest = 0
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i]
    if (point === undefined) {
      continue
    }
    const distance = distanceToSegment(point, first, last)
    if (distance > farthest) {
      farthest = distance
      index = i
    }
  }
  if (farthest <= tolerance) {
    return [first, last]
  }
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)]
}

const chaikin = (points: ReadonlyArray<Vertex>, closed: boolean, rounds: number): ReadonlyArray<Vertex> => {
  let current = [...points]
  for (let round = 0; round < rounds && current.length > 2; round++) {
    const first = current[0]
    const final = current.at(-1)
    if (first === undefined || final === undefined) {
      break
    }
    const next: Array<Vertex> = closed ? [] : [first]
    const last = closed ? current.length : current.length - 1
    for (let i = 0; i < last; i++) {
      const a = current[i]
      const b = current[(i + 1) % current.length]
      if (a === undefined || b === undefined) {
        continue
      }
      next.push(
        { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 }
      )
    }
    if (!closed) {
      next.push(final)
    }
    current = next
  }
  return current
}

const format = (value: number): string => String(Math.round(value * 10) / 10)

export const traceRegions = (pixels: Uint8ClampedArray, side: number, options: TraceOptions): string => {
  const labels = quantize(smoothColors(pixels, side, options.blurRadius), options.colors)
  const cleaned = majority(labels, side, options.colors, options.cleanup)
  const regions = mergeSmallRegions(cleaned, side, options.minRegion, options.minThickness)
  const scale = options.outputSize / side
  const paths = boundaryChains(regions, side)
    .map(({ points, closed }) => {
      const simple = simplify(points, options.simplify)
      const smooth = chaikin(closed ? simple.slice(0, -1) : simple, closed, options.smoothing)
      const [first, ...rest] = smooth
      if (first === undefined || rest.length === 0) {
        return ""
      }
      return `M${format(first.x * scale)} ${format(first.y * scale)}${rest
        .map((p) => `L${format(p.x * scale)} ${format(p.y * scale)}`)
        .join("")}${closed ? "Z" : ""}`
    })
    .filter((path) => path.length > 0)
  return paths.length === 0 ? "" : `<path fill="none" d="${paths.join("")}"/>`
}
