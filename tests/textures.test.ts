import assert from "node:assert/strict"
import { test } from "bun:test"
import { Finishes } from "../src/constants/palette.ts"
import type { MagicFinish } from "../src/domain/coloring.ts"
import { hexToRgba } from "../src/engine/color.ts"
import { makeTexture, sampleTexture } from "../src/engine/textures.ts"

const base = hexToRgba("#1E88E5")
const magic = Finishes.filter((id): id is MagicFinish => id !== "plain")

test("every magic finish builds an opaque tile of the declared size", () => {
  for (const finish of magic) {
    const texture = makeTexture(finish, base)
    assert.equal(texture.data.length, texture.width * texture.height * 4, finish)
    for (let i = 3; i < texture.data.length; i += 4) {
      assert.equal(texture.data[i], 255, finish)
    }
  }
})

test("pattern finishes use the crayon colour", () => {
  for (const finish of ["stripes", "dots", "checks", "hearts", "stars"] as const) {
    const texture = makeTexture(finish, base)
    let found = false
    for (let y = 0; y < texture.height && !found; y++) {
      for (let x = 0; x < texture.width && !found; x++) {
        const c = sampleTexture(texture, x, y)
        found = c.r === base.r && c.g === base.g && c.b === base.b
      }
    }
    assert.ok(found, `${finish} never shows the crayon colour`)
  }
})

test("sampling wraps around the tile, so patterns repeat seamlessly", () => {
  const texture = makeTexture("checks", base)
  assert.deepEqual(sampleTexture(texture, 3, 5), sampleTexture(texture, 3 + texture.width * 7, 5 + texture.height * 2))
})
