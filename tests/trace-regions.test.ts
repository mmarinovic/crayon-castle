import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { traceRegions } from "../src/engine/trace-regions.ts"

const side = 60

const image = (paint: (x: number, y: number) => readonly [number, number, number]) => {
  const pixels = new Uint8ClampedArray(side * side * 4)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const [r, g, b] = paint(x, y)
      pixels.set([r, g, b, 255], (y * side + x) * 4)
    }
  }
  return pixels
}

const options = { ...AppConfig.tracing, colors: 3, minRegion: 20, blurRadius: 1 }

test("a dark disc on white becomes one closed outline", () => {
  const pixels = image((x, y) => ((x - 30) ** 2 + (y - 30) ** 2 < 15 ** 2 ? [30, 30, 30] : [255, 255, 255]))
  const svg = traceRegions(pixels, side, options)
  assert.match(svg, /^<path fill="none" d="M[^"]+Z"\/>$/)
  assert.equal(svg.match(/M/g)?.length, 1)
})

test("speckles smaller than the minimum region are merged away", () => {
  const pixels = image((x, y) => (x % 17 === 0 && y % 17 === 0 ? [0, 0, 0] : [255, 255, 255]))
  assert.equal(traceRegions(pixels, side, options), "")
})

test("three colour bands give two borders that reach the edges", () => {
  const pixels = image((x) => (x < 20 ? [220, 40, 40] : x < 40 ? [40, 200, 60] : [40, 60, 220]))
  const svg = traceRegions(pixels, side, options)
  assert.equal(svg.match(/M/g)?.length, 2)
  assert.ok(!svg.includes("Z"), "open borders end on the picture edge")
})
