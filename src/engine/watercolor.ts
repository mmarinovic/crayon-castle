import { hexToRgb } from "./color.ts"
import { clamp } from "./geometry.ts"

export const WatercolorBrushes = ["water", "paint", "drop"] as const
export type WatercolorBrush = (typeof WatercolorBrushes)[number]

export type Pigment = readonly [number, number, number]

export interface WetField {
  readonly cols: number
  readonly rows: number
  readonly water: Float32Array
  readonly wet: Float32Array
  readonly dry: Float32Array
  readonly flow: Float32Array
}

export interface FlowRules {
  readonly spread: number
  readonly edge: number
  readonly deposit: number
  readonly dryMs: number
}

export interface WetTint {
  readonly r: number
  readonly g: number
  readonly b: number
  readonly alpha: number
}

export interface FieldSize {
  readonly cols: number
  readonly rows: number
}

export const fieldSize = (width: number, height: number, cells: number): FieldSize => {
  const longest = Math.max(1, width, height)
  return {
    cols: Math.max(2, Math.round((width / longest) * cells)),
    rows: Math.max(2, Math.round((height / longest) * cells))
  }
}

export const makeField = (cols: number, rows: number): WetField => ({
  cols,
  rows,
  water: new Float32Array(cols * rows),
  wet: new Float32Array(cols * rows * 3),
  dry: new Float32Array(cols * rows * 3),
  flow: new Float32Array(cols * rows * 4)
})

export const copyField = (field: WetField): WetField => ({
  cols: field.cols,
  rows: field.rows,
  water: field.water.slice(),
  wet: field.wet.slice(),
  dry: field.dry.slice(),
  flow: new Float32Array(field.flow.length)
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

export const dab = (
  field: WetField,
  at: { readonly x: number; readonly y: number },
  radius: number,
  water: number,
  pigment: Pigment | null,
  load: number,
  maxDensity: number
): void => {
  const { cols, rows } = field
  const reach = Math.max(0.5, radius)
  const left = Math.max(0, Math.floor(at.x - reach))
  const right = Math.min(cols - 1, Math.ceil(at.x + reach))
  const top = Math.max(0, Math.floor(at.y - reach))
  const bottom = Math.min(rows - 1, Math.ceil(at.y + reach))
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const share = Math.hypot(x - at.x, y - at.y) / reach
      if (share > 1) {
        continue
      }
      const soft = share < 0.6 ? 1 : 1 - ((share - 0.6) / 0.4) ** 2
      const cell = y * cols + x
      field.water[cell] = Math.min(1, Math.max(field.water[cell] ?? 0, water * Math.sqrt(soft)))
      if (pigment === null) {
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

const exchange = (field: WetField, from: number, to: number, spread: number, edge: number): void => {
  const water = field.water
  const a = water[from] ?? 0
  const b = water[to] ?? 0
  if (a <= 0 || b <= 0) {
    return
  }
  const mix = Math.min(0.15, Math.min(a, b) * spread)
  const lean = Math.min(0.08, Math.abs(a - b) * edge)
  const downhill = a > b ? from : to
  const flow = field.flow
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

export const stepField = (field: WetField, seconds: number, rules: FlowRules): boolean => {
  const { cols, rows, water, wet, dry, flow } = field
  flow.fill(0)
  const spread = rules.spread * seconds
  const edge = rules.edge * seconds
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = y * cols + x
      if ((water[cell] ?? 0) <= 0) {
        continue
      }
      if (x + 1 < cols) {
        exchange(field, cell, cell + 1, spread, edge)
      }
      if (y + 1 < rows) {
        exchange(field, cell, cell + cols, spread, edge)
      }
    }
  }
  const evaporate = (seconds * 1000) / rules.dryMs
  let wetLeft = false
  for (let cell = 0; cell < water.length; cell++) {
    const before = water[cell] ?? 0
    for (let channel = 0; channel < 3; channel++) {
      const slot = cell * 3 + channel
      wet[slot] = Math.max(0, (wet[slot] ?? 0) + (flow[cell * 4 + channel] ?? 0))
    }
    if (before <= 0) {
      continue
    }
    const after = Math.max(0, before + (flow[cell * 4 + 3] ?? 0) - evaporate)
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
  return wetLeft
}

export const fieldPixels = (field: WetField, out: Uint8ClampedArray, tint: WetTint): void => {
  const { water, wet, dry } = field
  for (let cell = 0; cell < water.length; cell++) {
    const shade = tint.alpha * (water[cell] ?? 0)
    const keep = 1 - shade
    const base = cell * 3
    const pixel = cell * 4
    const r = 255 * Math.exp(-((wet[base] ?? 0) + (dry[base] ?? 0)))
    const g = 255 * Math.exp(-((wet[base + 1] ?? 0) + (dry[base + 1] ?? 0)))
    const b = 255 * Math.exp(-((wet[base + 2] ?? 0) + (dry[base + 2] ?? 0)))
    out[pixel] = r * keep + tint.r * shade
    out[pixel + 1] = g * keep + tint.g * shade
    out[pixel + 2] = b * keep + tint.b * shade
    out[pixel + 3] = 255
  }
}
