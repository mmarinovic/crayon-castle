import assert from "node:assert/strict"
import { test } from "bun:test"
import { ThemeIds } from "../src/catalog/packs.ts"
import { Categories } from "../src/generated/catalog.ts"
import { countPictures, filterPictures } from "../src/catalog/filter.ts"
import { Pictures } from "../src/catalog/pictures.ts"

test("every picture has a unique id and a category with a label", () => {
  assert.equal(new Set(Pictures.map((picture) => picture.id)).size, Pictures.length)
  const labelled = new Set(ThemeIds)
  for (const picture of Pictures) {
    assert.ok(labelled.has(picture.theme), `${picture.id} has category ${picture.theme}`)
  }
})

test("every category has at least one picture", () => {
  for (const category of Categories) {
    assert.ok(countPictures(Pictures, category.id) > 0, `${category.id} is empty`)
  }
})

test("all packs is the whole library", () => {
  assert.equal(countPictures(Pictures, "all"), Pictures.length)
})

test("every pack has a cover picture from its own pack", () => {
  for (const category of Categories) {
    const cover = Pictures.find((picture) => picture.id === category.cover)
    assert.equal(cover?.theme, category.id, `${category.id} cover ${category.cover}`)
  }
})

test("my coloring lists only started pictures", () => {
  const started = new Set(["castle", "owl"])
  const pictures = filterPictures(Pictures, "mine", (id) => started.has(id))
  assert.deepEqual(pictures.map((picture) => picture.id).sort(), ["castle", "owl"])
})

test("a season can cross New Year", async () => {
  const { isInSeason } = await import("../src/catalog/packs.ts")
  const christmas = { from: "12-01", to: "01-06" }
  assert.equal(isInSeason(christmas, new Date(2026, 11, 24)), true)
  assert.equal(isInSeason(christmas, new Date(2027, 0, 3)), true)
  assert.equal(isInSeason(christmas, new Date(2027, 6, 1)), false)
  assert.equal(isInSeason({ from: "06-01", to: "08-31" }, new Date(2027, 6, 1)), true)
  assert.equal(isInSeason(null, new Date(2027, 6, 1)), false)
})
