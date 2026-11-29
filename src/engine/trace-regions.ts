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
  const clamp = (value: number) => Math.min(side - 1, Math.max(0, value))
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      let total = 0
      for (let k = -radius; k <= radius; k++) {
        total += source[y * side + clamp(x + k)]!
      }
      horizontal[y * side + x] = total / span
    }
  }
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      let total = 0
      for (let k = -radius; k <= radius; k++) {
        total += horizontal[clamp(y + k) * side + x]!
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
  const order = Array.from({ length: total }, (_, i) => i).sort(
    (a, b) => red[a]! + green[a]! + blue[a]! - (red[b]! + green[b]! + blue[b]!)
  )
  const centers = Array.from({ length: count }, (_, k) => {
    const i = order[Math.floor(((k + 0.5) * total) / count)]!
    return [red[i]!, green[i]!, blue[i]!]
  })
  const labels = new Int32Array(total)
  for (let round = 0; round < 8; round++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (let i = 0; i < total; i++) {
      let best = 0
      let bestDistance = Number.POSITIVE_INFINITY
      for (let k = 0; k < count; k++) {
        const center = centers[k]!
        const distance = (red[i]! - center[0]!) ** 2 + (green[i]! - center[1]!) ** 2 + (blue[i]! - center[2]!) ** 2
        if (distance < bestDistance) {
          bestDistance = distance
          best = k
        }
      }
      labels[i] = best
      const sum = sums[best]!
      sum[0]! += red[i]!
      sum[1]! += green[i]!
      sum[2]! += blue[i]!
      sum[3]! += 1
    }
    sums.forEach((sum, k) => {
      if (sum[3]! > 0) {
        centers[k] = [sum[0]! / sum[3]!, sum[1]! / sum[3]!, sum[2]! / sum[3]!]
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
            const yy = Math.min(side - 1, Math.max(0, y + dy))
            const xx = Math.min(side - 1, Math.max(0, x + dx))
            votes[current[yy * side + xx]!]!++
          }
        }
        let best = current[y * side + x]!
        for (let k = 0; k < count; k++) {
          if (votes[k]! > votes[best]!) {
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

const neighbours = (i: number, side: number): ReadonlyArray<number> => {
  const x = i % side
  const result: Array<number> = []
  if (x > 0) {
    result.push(i - 1)
  }
  if (x < side - 1) {
    result.push(i + 1)
  }
  if (i >= side) {
    result.push(i - side)
  }
  if (i < side * side - side) {
    result.push(i + side)
  }
  return result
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
      const i = stack[--top]!
      size++
      for (const n of neighbours(i, side)) {
        if (ids[n] === -1 && labels[n] === labels[start]) {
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
    if (neighbours(i, side).some((n) => ids[n] !== ids[i])) {
      result[ids[i]!]! += 1
    }
  }
  return result
}

const mergeSmallRegions = (labels: Int32Array, side: number, minRegion: number, minThickness: number): Int32Array => {
  let current = labels
  for (let pass = 0; pass < 8; pass++) {
    const { ids, sizes } = components(current, side)
    const edges = perimeters(ids, side, sizes.length)
    const small = sizes.map((size, id) => size < minRegion || size < edges[id]! * minThickness)
    if (!small.some(Boolean)) {
      return ids
    }
    const borders = new Map<number, Map<number, number>>()
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!
      if (!small[id]) {
        continue
      }
      for (const n of neighbours(i, side)) {
        const other = ids[n]!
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
      next[i] = target.get(ids[i]!) ?? ids[i]!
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
      const options = adjacency.get(current)!
      if (options.length !== 2 || current === start) {
        break
      }
      const following = options[0] === previous ? options[1]! : options[0]!
      if (used.has(key(current, following))) {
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
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

const simplify = (points: ReadonlyArray<Vertex>, tolerance: number): Array<Vertex> => {
  if (points.length < 3) {
    return [...points]
  }
  let index = 0
  let farthest = 0
  for (let i = 1; i < points.length - 1; i++) {
    const distance = distanceToSegment(points[i]!, points[0]!, points.at(-1)!)
    if (distance > farthest) {
      farthest = distance
      index = i
    }
  }
  if (farthest <= tolerance) {
    return [points[0]!, points.at(-1)!]
  }
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)]
}

const chaikin = (points: ReadonlyArray<Vertex>, closed: boolean, rounds: number): ReadonlyArray<Vertex> => {
  let current = [...points]
  for (let round = 0; round < rounds && current.length > 2; round++) {
    const next: Array<Vertex> = closed ? [] : [current[0]!]
    const last = closed ? current.length : current.length - 1
    for (let i = 0; i < last; i++) {
      const a = current[i]!
      const b = current[(i + 1) % current.length]!
      next.push(
        { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 }
      )
    }
    if (!closed) {
      next.push(current.at(-1)!)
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
      if (smooth.length < 2) {
        return ""
      }
      const [first, ...rest] = smooth
      return `M${format(first!.x * scale)} ${format(first!.y * scale)}${rest
        .map((p) => `L${format(p.x * scale)} ${format(p.y * scale)}`)
        .join("")}${closed ? "Z" : ""}`
    })
    .filter((path) => path.length > 0)
  return paths.length === 0 ? "" : `<path fill="none" d="${paths.join("")}"/>`
}
