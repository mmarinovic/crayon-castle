import assert from "node:assert/strict"
import { test } from "bun:test"
import { PaintSurface } from "../src/board/paint-surface.ts"
import { REGION } from "../src/engine/flood-fill.ts"

const size = 64

const isCanvas = <T extends { readonly width: number; readonly getContext: unknown }>(
  value: T
): value is T & HTMLCanvasElement => typeof value.getContext === "function" && value.width > 0

const fakeCanvas = () => {
  const pixels = new Uint8ClampedArray(size * size * 4)
  const reads = { count: 0 }
  const context = {
    getImageData: () => {
      reads.count++
      return { data: new Uint8ClampedArray(pixels), width: size, height: size }
    },
    putImageData: (image: { data: Uint8ClampedArray }) => pixels.set(image.data),
    clearRect: () => pixels.fill(0)
  }
  const canvas = { width: size, height: size, getContext: () => context }
  if (!isCanvas(canvas)) {
    throw new Error("the fake canvas has no 2D context")
  }
  return { canvas, pixels, reads }
}

const onePixel = (index: number) => {
  const mask = new Uint8Array(size * size)
  mask[index] = REGION
  return mask
}

test("a cleared surface is blank without reading its pixels", () => {
  const { canvas, reads } = fakeCanvas()
  const surface = new PaintSurface(canvas)
  surface.clear()
  assert.equal(surface.isBlank(), true)
  assert.equal(reads.count, 0)
})

test("a single painted pixel anywhere makes the surface not blank", () => {
  for (const index of [0, 1, 7, size + 3, size * size - 1]) {
    const { canvas } = fakeCanvas()
    const surface = new PaintSurface(canvas)
    surface.clear()
    surface.fillMask(onePixel(index), { kind: "solid", color: { r: 10, g: 20, b: 30, a: 255 } })
    assert.equal(surface.isBlank(), false, `pixel ${index}`)
  }
})

test("a surface whose paint was all erased is blank again", () => {
  const { canvas } = fakeCanvas()
  const surface = new PaintSurface(canvas)
  surface.clear()
  surface.fillMask(onePixel(5), { kind: "solid", color: { r: 10, g: 20, b: 30, a: 255 } })
  assert.equal(surface.isBlank(), false)
  surface.fillMask(onePixel(5), { kind: "erase" })
  assert.equal(surface.isBlank(), true)
})

test("a new surface checks what its canvas already holds", () => {
  const { canvas, pixels } = fakeCanvas()
  pixels[4 * 9 + 3] = 255
  assert.equal(new PaintSurface(canvas).isBlank(), false)
})
