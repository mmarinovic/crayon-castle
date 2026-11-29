import assert from "node:assert/strict"
import { test } from "bun:test"
import { editDistance, searchPictures } from "../src/catalog/search.ts"
import { Pictures } from "../src/catalog/pictures.ts"
import { textFor } from "../src/i18n/text.ts"

const english = textFor("en")
const croatian = textFor("hr")
const croatianIds = (query: string) => searchPictures(Pictures, query, croatian).map((hit) => hit.picture.id)

const top = (query: string) => searchPictures(Pictures, query, english)[0]?.picture.id

test("an exact name ranks first", () => {
  assert.equal(top("unicorn"), "unicorn")
})

test("typos still find the picture", () => {
  assert.equal(top("unicron"), "unicorn")
  assert.equal(top("elefant"), "elephant")
  assert.equal(top("snowmen"), "snowman")
})

test("the start of a word is enough", () => {
  assert.equal(top("gingerb"), "gingerbread")
})

test("theme words find every picture in the theme", () => {
  const ids = new Set(searchPictures(Pictures, "dinosaur", english).map((hit) => hit.picture.id))
  assert.ok(ids.has("trex") && ids.has("longneck"))
})

test("every word of the query has to match", () => {
  assert.deepEqual(searchPictures(Pictures, "christmas tree", english).map((hit) => hit.picture.id)[0], "xmas-tree")
  assert.equal(searchPictures(Pictures, "zzzz qqqq", english).length, 0)
})

test("edit distance counts a swapped pair of letters as one typo", () => {
  assert.equal(editDistance("unciorn", "unicorn"), 1)
  assert.equal(editDistance("cat", "cat"), 0)
})

test("in Croatian, Croatian names and words find pictures, with or without accents", () => {
  assert.ok(croatianIds("mačka").includes("cat"))
  assert.ok(croatianIds("macka").includes("cat"))
  assert.ok(croatianIds("leptir").includes("half-butterfly"))
})

test("English words still work when the app is in Croatian", () => {
  assert.ok(searchPictures(Pictures, "unicorn", croatian).some((hit) => hit.picture.id === "unicorn"))
})
