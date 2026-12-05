import { Resvg } from "@resvg/resvg-js"

export interface AreaReport {
  readonly areas: number
  readonly tiny: number
}

const Size = 400
const WallDarkness = 100

const documentFor = (inner: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${Size}" height="${Size}">` +
  `<rect width="400" height="400" fill="#fff"/>` +
  `<g fill="#fff" stroke="#000" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`

export const measureAreas = (inner: string, minimumArea: number, ignoreBelow: number): AreaReport => {
  const pixels = new Resvg(documentFor(inner)).render().pixels
  const open = new Uint8Array(Size * Size)
  for (let i = 0; i < open.length; i++) {
    const darkness = 255 - ((pixels[i * 4] ?? 0) + (pixels[i * 4 + 1] ?? 0) + (pixels[i * 4 + 2] ?? 0)) / 3
    open[i] = darkness > WallDarkness ? 0 : 1
  }
  const seen = new Uint8Array(open.length)
  const stack = new Int32Array(open.length)
  let areas = 0
  let tiny = 0
  for (let start = 0; start < open.length; start++) {
    if (!open[start] || seen[start]) {
      continue
    }
    let top = 0
    let count = 0
    stack[top++] = start
    seen[start] = 1
    while (top > 0) {
      const i = stack[--top] ?? 0
      count++
      const x = i % Size
      if (x > 0 && open[i - 1] && !seen[i - 1]) {
        seen[i - 1] = 1
        stack[top++] = i - 1
      }
      if (x < Size - 1 && open[i + 1] && !seen[i + 1]) {
        seen[i + 1] = 1
        stack[top++] = i + 1
      }
      if (i >= Size && open[i - Size] && !seen[i - Size]) {
        seen[i - Size] = 1
        stack[top++] = i - Size
      }
      if (i < open.length - Size && open[i + Size] && !seen[i + Size]) {
        seen[i + Size] = 1
        stack[top++] = i + Size
      }
    }
    if (count < ignoreBelow) {
      continue
    }
    areas++
    if (count < minimumArea) {
      tiny++
    }
  }
  return { areas, tiny }
}
