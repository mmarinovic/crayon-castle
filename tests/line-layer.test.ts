import assert from "node:assert/strict"
import { test } from "bun:test"
import { buildLineLayer, nearestWall } from "../src/engine/line-layer.ts"
import type { LineLayer } from "../src/engine/line-layer.ts"

const size = 9

const layerWithWalls = (walls: ReadonlyArray<readonly [number, number]>): LineLayer => {
  const wall = new Uint8Array(size * size)
  for (const [x, y] of walls) {
    wall[y * size + x] = 1
  }
  return { size, alpha: new Uint8Array(size * size), wall }
}

test("the nearest wall pixel within the radius is found", () => {
  const layer = layerWithWalls([
    [7, 4],
    [4, 6]
  ])
  assert.deepEqual(nearestWall(layer, 4, 4, 3), { x: 4, y: 6 })
  assert.deepEqual(nearestWall(layer, 6.6, 4.2, 3), { x: 7, y: 4 })
})

test("a point on a wall is its own nearest wall", () => {
  assert.deepEqual(nearestWall(layerWithWalls([[2, 2]]), 2, 2, 2), { x: 2, y: 2 })
})

test("walls past the radius or off the edges are not found", () => {
  assert.equal(nearestWall(layerWithWalls([[8, 8]]), 2, 2, 3), null)
  assert.equal(nearestWall(layerWithWalls([]), 0, 0, 4), null)
  assert.deepEqual(nearestWall(layerWithWalls([[0, 0]]), 0.4, 0.4, 1), { x: 0, y: 0 })
})

test("the radius is round, so a diagonal corner just past it is skipped", () => {
  assert.equal(nearestWall(layerWithWalls([[6, 6]]), 4, 4, 2), null)
  assert.deepEqual(nearestWall(layerWithWalls([[6, 4]]), 4, 4, 2), { x: 6, y: 4 })
})

test("dark line pixels become walls, light ones stay open, and faint paper noise is dropped", () => {
  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 128, 128, 128, 255, 200, 200, 200, 255, 250, 250, 250, 255])
  const { layer, overlay } = buildLineLayer(pixels, 2, { r: 42, g: 35, b: 80 })
  assert.deepEqual([...layer.wall], [1, 1, 0, 0])
  assert.deepEqual([...layer.alpha], [255, 127, 55, 0])
  assert.deepEqual(Array.from(overlay.slice(0, 4)), [42, 35, 80, 255])
  assert.equal(overlay[15], 0)
})
