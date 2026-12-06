import { hexToRgb } from "./color.ts"
import { clamp } from "./geometry.ts"
import { seededRandom } from "./random.ts"

export const WatercolorBrushes = ["paint", "water", "drop"] as const
export type WatercolorBrush = (typeof WatercolorBrushes)[number]

export type Pigment = readonly [number, number, number]

export interface WetField {
  readonly cols: number
  readonly rows: number
  readonly grain: Float32Array
  readonly water: Float32Array
  readonly wet: Float32Array
  readonly dry: Float32Array
  readonly flow: Float32Array
  readonly rim: Uint8Array
}

export interface FlowRules {
  readonly spread: number
  readonly edge: number
  readonly deposit: number
  readonly dryMs: number
  readonly creep: number
  readonly creepRate: number
  readonly rimDrying: number
}

export interface WetTint {
  readonly r: number
  readonly g: number
  readonly b: number
  readonly alpha: number
  readonly granulation: number
}

export interface FieldSize {
  readonly cols: number
  readonly rows: number
}

export interface DabShape {
  readonly ragged: number
  readonly bloom: number
  readonly lift: number
}

export const SmoothDab: DabShape = { ragged: 0, bloom: 0, lift: 0 }

export const fieldSize = (width: number, height: number, cells: number): FieldSize => {
  const longest = Math.max(1, width, height)
  return {
    cols: Math.max(2, Math.round((width / longest) * cells)),
    rows: Math.max(2, Math.round((height / longest) * cells))
  }
}

const blurInto = (from: Float32Array, cols: number, rows: number): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(from.length)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
            sum += from[ny * cols + nx] ?? 0
            count++
          }
        }
      }
      out[y * cols + x] = sum / count
    }
  }
  return out
}

export const paperGrain = (cols: number, rows: number, seed: number): Float32Array => {
  const random = seededRandom(seed >>> 0 || 1)
  const fine = new Float32Array(cols * rows).map(() => random())
  const coarse = [0, 1, 2, 3].reduce(
    (field) => blurInto(field, cols, rows),
    new Float32Array(cols * rows).map(() => random())
  )
  let low = Infinity
  let high = -Infinity
  coarse.forEach((value) => {
    low = Math.min(low, value)
    high = Math.max(high, value)
  })
  const span = Math.max(1e-6, high - low)
  return fine.map((value, cell) => clamp(0.35 * value + 0.65 * (((coarse[cell] ?? 0) - low) / span), 0, 1))
}

export const makeField = (cols: number, rows: number, seed = 1): WetField => ({
  cols,
  rows,
  grain: paperGrain(cols, rows, seed),
  water: new Float32Array(cols * rows),
  wet: new Float32Array(cols * rows * 3),
  dry: new Float32Array(cols * rows * 3),
  flow: new Float32Array(cols * rows * 4),
  rim: new Uint8Array(cols * rows)
})

export const copyField = (field: WetField): WetField => ({
  cols: field.cols,
  rows: field.rows,
  grain: field.grain,
  water: field.water.slice(),
  wet: field.wet.slice(),
  dry: field.dry.slice(),
  flow: new Float32Array(field.flow.length),
  rim: new Uint8Array(field.rim.length)
})

export const restoreField = (into: WetField, from: WetField): void => {
  into.water.set(from.water)
  into.wet.set(from.wet)
  into.dry.set(from.dry)
}

export const emptyField = (field: WetField): void => {
  field.water.fill(0)
  field.wet.fill(0)
  field.dry.fill(0)
}

export const fieldBytes = (field: WetField): number => (field.water.length + field.wet.length + field.dry.length) * 4

export const pigmentOf = (hex: string, strength: number): Pigment => {
  const { r, g, b } = hexToRgb(hex)
  const density = (channel: number) => -Math.log(clamp(channel / 255, 0.04, 1)) * strength
  return [density(r), density(g), density(b)]
}

export const isWet = (field: WetField): boolean => field.water.some((value) => value > 0)

export const totalPigment = (field: WetField): number => {
  let sum = 0
  for (let index = 0; index < field.wet.length; index++) {
    sum += (field.wet[index] ?? 0) + (field.dry[index] ?? 0)
  }
  return sum
}

const pushToRim = (
  field: WetField,
  at: { readonly x: number; readonly y: number },
  reach: number,
  box: readonly [number, number, number, number],
  bloom: number
): void => {
  const { cols, wet } = field
  const [left, right, top, bottom] = box
  const moved = [0, 0, 0]
  const rim: Array<number> = []
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const share = Math.hypot(x - at.x, y - at.y) / reach
      const cell = y * cols + x
      if (share < 0.7) {
        const take = bloom * (1 - share / 0.7)
        for (let channel = 0; channel < 3; channel++) {
          const slot = cell * 3 + channel
          const out = (wet[slot] ?? 0) * take
          wet[slot] = (wet[slot] ?? 0) - out
          moved[channel] = (moved[channel] ?? 0) + out
        }
      } else if (share <= 1.05) {
        rim.push(cell)
      }
    }
  }
  if (rim.length === 0) {
    rim.push(Math.round(at.y) * cols + Math.round(at.x))
  }
  rim.forEach((cell) => {
    for (let channel = 0; channel < 3; channel++) {
      const slot = cell * 3 + channel
      wet[slot] = (wet[slot] ?? 0) + (moved[channel] ?? 0) / rim.length
    }
  })
}

export const dab = (
  field: WetField,
  at: { readonly x: number; readonly y: number },
  radius: number,
  water: number,
  pigment: Pigment | null,
  load: number,
  maxDensity: number,
  shape: DabShape = SmoothDab
): void => {
  const { cols, rows, grain } = field
  const reach = Math.max(0.5, radius)
  const left = Math.max(0, Math.floor(at.x - reach * 1.1))
  const right = Math.min(cols - 1, Math.ceil(at.x + reach * 1.1))
  const top = Math.max(0, Math.floor(at.y - reach * 1.1))
  const bottom = Math.min(rows - 1, Math.ceil(at.y + reach * 1.1))
  if (pigment === null && shape.bloom > 0) {
    pushToRim(field, at, reach, [left, right, top, bottom], shape.bloom)
  }
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const cell = y * cols + x
      const share = Math.hypot(x - at.x, y - at.y) / reach + ((grain[cell] ?? 0.5) - 0.5) * shape.ragged
      if (share > 1) {
        continue
      }
      const soft = share < 0.6 ? 1 : 1 - ((share - 0.6) / 0.4) ** 2
      field.water[cell] = Math.min(1, Math.max(field.water[cell] ?? 0, water * Math.sqrt(soft)))
      if (pigment === null) {
        if (shape.lift > 0) {
          for (let channel = 0; channel < 3; channel++) {
            const slot = cell * 3 + channel
            const lifted = (field.dry[slot] ?? 0) * shape.lift * soft
            field.dry[slot] = (field.dry[slot] ?? 0) - lifted
            field.wet[slot] = (field.wet[slot] ?? 0) + lifted
          }
        }
        continue
      }
      for (let channel = 0; channel < 3; channel++) {
        const slot = cell * 3 + channel
        const room = maxDensity - (field.wet[slot] ?? 0) - (field.dry[slot] ?? 0)
        field.wet[slot] = (field.wet[slot] ?? 0) + clamp((pigment[channel] ?? 0) * load * soft, 0, Math.max(0, room))
      }
    }
  }
}

const exchange = (field: WetField, from: number, to: number, spread: number, edge: number, creep: number): void => {
  const water = field.water
  const a = water[from] ?? 0
  const b = water[to] ?? 0
  if (a <= 0 && b <= 0) {
    return
  }
  const flow = field.flow
  if (a <= 0 || b <= 0) {
    const source = a > 0 ? from : to
    const target = a > 0 ? to : from
    const level = Math.max(a, b)
    const push = Math.min(0.2, (level - creep) * spread * (field.grain[target] ?? 0.5))
    if (level <= creep || push <= 0) {
      return
    }
    const carry = push / level
    for (let channel = 0; channel < 3; channel++) {
      const moved = (field.wet[source * 3 + channel] ?? 0) * carry
      flow[source * 4 + channel] = (flow[source * 4 + channel] ?? 0) - moved
      flow[target * 4 + channel] = (flow[target * 4 + channel] ?? 0) + moved
    }
    flow[source * 4 + 3] = (flow[source * 4 + 3] ?? 0) - push
    flow[target * 4 + 3] = (flow[target * 4 + 3] ?? 0) + push
    return
  }
  const mix = Math.min(0.15, Math.max(a, b) * spread)
  const rimFrom = field.rim[from] ?? 0
  const rimTo = field.rim[to] ?? 0
  const lean = Math.min(0.08, edge * Math.abs(rimFrom - rimTo))
  const downhill = rimFrom > rimTo ? to : from
  for (let channel = 0; channel < 3; channel++) {
    const pa = field.wet[from * 3 + channel] ?? 0
    const pb = field.wet[to * 3 + channel] ?? 0
    const even = mix * (pa - pb)
    const out = lean * (downhill === from ? pa : pb)
    const moved = even + (downhill === from ? out : -out)
    flow[from * 4 + channel] = (flow[from * 4 + channel] ?? 0) - moved
    flow[to * 4 + channel] = (flow[to * 4 + channel] ?? 0) + moved
  }
  const level = mix * 0.5 * (a - b)
  flow[from * 4 + 3] = (flow[from * 4 + 3] ?? 0) - level
  flow[to * 4 + 3] = (flow[to * 4 + 3] ?? 0) + level
}

const dryNeighbours = (water: Float32Array, cols: number, rows: number, x: number, y: number): number => {
  const cell = y * cols + x
  return (
    (x === 0 || (water[cell - 1] ?? 0) <= 0 ? 1 : 0) +
    (x === cols - 1 || (water[cell + 1] ?? 0) <= 0 ? 1 : 0) +
    (y === 0 || (water[cell - cols] ?? 0) <= 0 ? 1 : 0) +
    (y === rows - 1 || (water[cell + cols] ?? 0) <= 0 ? 1 : 0)
  )
}

export const stepField = (field: WetField, seconds: number, rules: FlowRules): boolean => {
  const { cols, rows, water, wet, dry, flow, rim } = field
  flow.fill(0)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = y * cols + x
      rim[cell] = (water[cell] ?? 0) > 0 ? dryNeighbours(water, cols, rows, x, y) : 0
    }
  }
  const spread = rules.spread * seconds
  const edge = rules.edge * seconds
  const creepRate = rules.creepRate * seconds
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = y * cols + x
      const here = (water[cell] ?? 0) > 0
      if (x + 1 < cols && (here || (water[cell + 1] ?? 0) > 0)) {
        const both = here && (water[cell + 1] ?? 0) > 0
        exchange(field, cell, cell + 1, both ? spread : creepRate, edge, rules.creep)
      }
      if (y + 1 < rows && (here || (water[cell + cols] ?? 0) > 0)) {
        const both = here && (water[cell + cols] ?? 0) > 0
        exchange(field, cell, cell + cols, both ? spread : creepRate, edge, rules.creep)
      }
    }
  }
  const evaporate = (seconds * 1000) / rules.dryMs
  let wetLeft = false
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = y * cols + x
      const before = water[cell] ?? 0
      const gained = flow[cell * 4 + 3] ?? 0
      for (let channel = 0; channel < 3; channel++) {
        const slot = cell * 3 + channel
        wet[slot] = Math.max(0, (wet[slot] ?? 0) + (flow[cell * 4 + channel] ?? 0))
      }
      if (before <= 0 && gained <= 0) {
        continue
      }
      const edgeCount = before > 0 ? (rim[cell] ?? 0) : 4
      const after = Math.max(0, before + gained - evaporate * (1 + (rules.rimDrying * edgeCount) / 4))
      water[cell] = after
      const settle = after <= 0 ? 1 : clamp(rules.deposit * seconds * (1 - after), 0, 1)
      for (let channel = 0; channel < 3; channel++) {
        const slot = cell * 3 + channel
        const sink = (wet[slot] ?? 0) * settle
        wet[slot] = (wet[slot] ?? 0) - sink
        dry[slot] = (dry[slot] ?? 0) + sink
      }
      wetLeft = wetLeft || after > 0
    }
  }
  return wetLeft
}

export const fieldPixels = (field: WetField, out: Uint8ClampedArray, tint: WetTint): void => {
  const { water, wet, dry, grain } = field
  for (let cell = 0; cell < water.length; cell++) {
    const shade = tint.alpha * (water[cell] ?? 0)
    const keep = 1 - shade
    const base = cell * 3
    const pixel = cell * 4
    const settled = 1 + tint.granulation * ((grain[cell] ?? 0.5) - 0.5)
    const r = 255 * Math.exp(-((wet[base] ?? 0) + (dry[base] ?? 0) * settled))
    const g = 255 * Math.exp(-((wet[base + 1] ?? 0) + (dry[base + 1] ?? 0) * settled))
    const b = 255 * Math.exp(-((wet[base + 2] ?? 0) + (dry[base + 2] ?? 0) * settled))
    out[pixel] = r * keep + tint.r * shade
    out[pixel + 1] = g * keep + tint.g * shade
    out[pixel + 2] = b * keep + tint.b * shade
    out[pixel + 3] = 255
  }
}
