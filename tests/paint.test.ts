import assert from "node:assert/strict"
import { test } from "bun:test"
import { Finishes } from "../src/constants/palette.ts"
import { resolvePaint } from "../src/engine/paint.ts"

test("the eraser erases whatever the finish", () => {
  for (const finish of Finishes) {
    assert.deepEqual(resolvePaint("eraser", finish), { kind: "erase" })
  }
})

test("a plain ink paints its solid colour", () => {
  assert.deepEqual(resolvePaint("#e53935", "plain"), { kind: "solid", color: { r: 229, g: 57, b: 53, a: 255 } })
})

test("a magic finish paints a texture keyed by finish and ink", () => {
  const paint = resolvePaint("#e53935", "stripes")
  assert.equal(paint.kind, "texture")
  assert.equal(paint.kind === "texture" && paint.key, "stripes:#e53935")
  const other = resolvePaint("#1e88e5", "stripes")
  assert.equal(other.kind === "texture" && other.key, "stripes:#1e88e5")
  assert.notEqual(paint, other)
})

test("rainbow ignores the ink, and textures are built once per key", () => {
  const red = resolvePaint("#e53935", "rainbow")
  const blue = resolvePaint("#1e88e5", "rainbow")
  assert.equal(red.kind === "texture" && red.key, "rainbow")
  assert.equal(red, blue)
  assert.equal(resolvePaint("#e53935", "dots"), resolvePaint("#e53935", "dots"))
})
