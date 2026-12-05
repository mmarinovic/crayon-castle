import assert from "node:assert/strict"
import { test } from "bun:test"
import { findPicture } from "../src/catalog/pictures.ts"
import { AppConfig } from "../src/config.ts"
import { ColorByNumberPictures } from "../src/constants/color-by-number.ts"
import {
  areaAt,
  areaColors,
  areasLeft,
  findAreas,
  groupColors,
  isSolved,
  nearestArea,
  nextUnfinished,
  planNumbers
} from "../src/engine/color-by-number.ts"
import { rgbToHex } from "../src/engine/color.ts"

const size = 40

const wallsOf = (draw: (x: number, y: number) => boolean): Uint8Array => {
  const wall = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      wall[y * size + x] = draw(x, y) ? 1 : 0
    }
  }
  return wall
}

const split = wallsOf((x) => x === 10)

test("areas are the open parts between lines", () => {
  const layout = findAreas(split, size)
  assert.equal(layout.count, 2)
  assert.equal(layout.pixels[0], 10 * size)
  assert.equal(layout.pixels[1], 29 * size)
  assert.equal(areaAt(layout, 5, 5, 0), 0)
  assert.equal(areaAt(layout, 20, 5, 0), 1)
})

test("a tap on a line finds the nearest area", () => {
  const layout = findAreas(split, size)
  assert.equal(areaAt(layout, 10, 5, 0), -1)
  assert.notEqual(areaAt(layout, 10, 5, 2), -1)
})

test("the label sits deep inside an odd shape, not at its centroid", () => {
  const wall = wallsOf((x, y) => (y >= 10 && x <= 30) || x === 39 || y === 39)
  const layout = findAreas(wall, size)
  const point = layout.points[0]!
  assert.equal(layout.count, 1)
  assert.ok(point.x > 30 || point.y < 10, `label at ${point.x},${point.y}`)
  const ring = wallsOf((x, y) => x === 0 || y === 0 || x === 39 || y === 39)
  const centered = findAreas(ring, size)
  assert.ok(Math.abs(centered.points[0]!.x - 20) <= 2)
  assert.ok(Math.abs(centered.points[0]!.y - 20) <= 2)
  assert.ok(centered.radii[0]! >= 17)
})

test("each area takes the color most of it has in the example", () => {
  const layout = findAreas(split, size)
  const rgba = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let i = 0; i < size * size; i++) {
    if (i % size > 10) {
      rgba[i * 4] = 220
      rgba[i * 4 + 1] = 40
      rgba[i * 4 + 2] = 40
    }
  }
  rgba[(20 * size + 25) * 4 + 1] = 200
  const colors = areaColors(layout, rgba, 2)
  assert.equal(rgbToHex(colors[0]!), "#ffffff")
  assert.equal(rgbToHex(colors[1]!), "#dc2828")
})

test("close colors share one number and the palette stays short", () => {
  const red = { r: 229, g: 57, b: 53 }
  const darkerRed = { r: 220, g: 50, b: 50 }
  const blue = { r: 30, g: 136, b: 229 }
  const grouped = groupColors(
    [
      { color: red, weight: 10 },
      { color: darkerRed, weight: 4 },
      { color: blue, weight: 6 }
    ],
    8,
    12
  )
  assert.equal(grouped.colors.length, 2)
  assert.equal(grouped.groupOf[0], grouped.groupOf[1])
  assert.notEqual(grouped.groupOf[0], grouped.groupOf[2])
  assert.deepEqual(grouped.colors[0], red)
  const many = Array.from({ length: 20 }, (_, k) => ({
    color: { r: (k * 53) % 256, g: (k * 97) % 256, b: (k * 151) % 256 },
    weight: 1
  }))
  assert.ok(groupColors(many, 6, 1).colors.length <= 6)
})

test("white and tiny areas get no number", () => {
  const options = { ...AppConfig.colorByNumber, minPixels: 50, minRadius: 2 }
  const plan = planNumbers(
    [
      { color: { r: 255, g: 255, b: 255 }, pixels: 400, radius: 10 },
      { color: { r: 229, g: 57, b: 53 }, pixels: 400, radius: 10 },
      { color: { r: 30, g: 136, b: 229 }, pixels: 10, radius: 1 },
      { color: { r: 30, g: 136, b: 229 }, pixels: 300, radius: 8 }
    ],
    options
  )
  assert.deepEqual(plan.numbers, [null, 0, null, 1])
  assert.deepEqual(plan.palette, ["#e53935", "#1e88e5"])
})

test("every pixel belongs to its nearest chosen area", () => {
  const layout = findAreas(split, size)
  const nearest = nearestArea(layout.labels, size, (id) => id === 1)
  assert.ok(nearest.every((id) => id === 1))
  const both = nearestArea(layout.labels, size, () => true)
  assert.equal(both[5], 0)
  assert.equal(both[25], 1)
})

test("the crayon moves on to the next number that still has areas", () => {
  const numbers = [0, 1, null, 1, 2]
  assert.equal(areasLeft(numbers, [], 1), 2)
  assert.equal(nextUnfinished(numbers, [0], 3, 1), 1)
  assert.equal(nextUnfinished(numbers, [1, 3], 3, 1), 2)
  assert.equal(nextUnfinished(numbers, [0, 1, 3], 3, 0), 2)
  assert.equal(nextUnfinished(numbers, [0, 1, 3, 4], 3, 0), null)
  assert.ok(!isSolved(numbers, [0, 1, 3]))
  assert.ok(isSolved(numbers, [0, 1, 3, 4]))
})

test("every color-by-number picture is simple and has an example", () => {
  for (const id of ColorByNumberPictures) {
    const picture = findPicture(id)
    assert.ok(picture, id)
    assert.equal(picture.level, "simple", id)
    assert.ok(picture.example, id)
  }
})
