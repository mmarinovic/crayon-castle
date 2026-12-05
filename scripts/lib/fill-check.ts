import { Resvg } from "@resvg/resvg-js"
import { regionAt, REGION } from "../../src/engine/flood-fill.ts"
import { buildLineLayer } from "../../src/engine/line-layer.ts"
import { toSvgDocument } from "../../src/catalog/svg-document.ts"

export const FillCheck = { size: 800, speckArea: 40, minDepth: 3 }

export interface FillProblem {
  readonly kind: "leaks" | "unreachable" | "too-thin"
  readonly x: number
  readonly y: number
  readonly area: number
}

const neighbours = (i: number, size: number): ReadonlyArray<number> => {
  const x = i % size
  return [
    x > 0 ? i - 1 : -1,
    x < size - 1 ? i + 1 : -1,
    i >= size ? i - size : -1,
    i < size * size - size ? i + size : -1
  ]
}

export const checkFill = (inner: string, size = FillCheck.size): ReadonlyArray<FillProblem> => {
  const pixels = new Resvg(toSvgDocument(inner, size), { background: "#fff" }).render().pixels
  const { layer } = buildLineLayer(new Uint8ClampedArray(pixels), size, { r: 0, g: 0, b: 0 })
  const count = size * size
  const label = new Int32Array(count).fill(-1)
  const depth = new Uint16Array(count)
  for (let i = 0; i < count; i++) {
    depth[i] = layer.wall[i] ? 0 : 1
  }
  for (let level = 1; level < FillCheck.minDepth; level++) {
    for (let i = 0; i < count; i++) {
      if (depth[i] !== level) {
        continue
      }
      if (neighbours(i, size).every((n) => n >= 0 && (depth[n] ?? 0) >= level)) {
        depth[i] = level + 1
      }
    }
  }
  const problems: Array<FillProblem> = []
  const stack = new Int32Array(count)
  for (let start = 0; start < count; start++) {
    if (layer.wall[start] || (label[start] ?? -1) >= 0) {
      continue
    }
    const id = start
    let top = 0
    let area = 0
    let deepest = start
    stack[top++] = start
    label[start] = id
    while (top > 0) {
      const i = stack[--top] ?? 0
      area++
      if ((depth[i] ?? 0) > (depth[deepest] ?? 0)) {
        deepest = i
      }
      for (const n of neighbours(i, size)) {
        if (n >= 0 && !layer.wall[n] && (label[n] ?? 0) < 0) {
          label[n] = id
          stack[top++] = n
        }
      }
    }
    if (area < FillCheck.speckArea) {
      continue
    }
    const at = { x: deepest % size, y: Math.floor(deepest / size), area }
    if ((depth[deepest] ?? 0) < FillCheck.minDepth) {
      problems.push({ kind: "too-thin", ...at })
      continue
    }
    const mask = regionAt(layer, at.x, at.y)
    if (!mask) {
      problems.push({ kind: "unreachable", ...at })
      continue
    }
    let reached = 0
    let leaked = false
    for (let i = 0; i < count; i++) {
      if (mask[i] !== REGION) {
        continue
      }
      if (label[i] === id) {
        reached++
      } else {
        leaked = true
      }
    }
    if (leaked) {
      problems.push({ kind: "leaks", ...at })
    } else if (reached < area) {
      problems.push({ kind: "unreachable", ...at })
    }
  }
  return problems
}
