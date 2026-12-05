import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  buildSheets,
  clampText,
  containBox,
  coverPageFor,
  coverTitle,
  defaultTitle,
  fitTextSize,
  isBookReady,
  movePage,
  pageKey,
  parsePageKey,
  pictureArea,
  removePageAt,
  sheetCount,
  sheetPixels,
  togglePage
} from "../src/engine/coloring-book.ts"
import type { BookContent } from "../src/engine/coloring-book.ts"
import { PictureId } from "../src/domain/ids.ts"

const layout = {
  margin: AppConfig.coloringBook.margin,
  charWidth: AppConfig.coloringBook.charWidth,
  minTextSize: AppConfig.coloringBook.minTextSize
}
const templates = { plain: "My coloring book", named: "{name}'s coloring book" }
const a4 = AppConfig.coloringBook.papers.a4
const letter = AppConfig.coloringBook.papers.letter

test("page keys round-trip and reject junk", () => {
  assert.equal(pageKey({ source: "picture", id: PictureId.make("cat") }), "picture:cat")
  assert.deepEqual(parsePageKey("gallery:abc:1"), { source: "gallery", id: "abc:1" })
  assert.equal(parsePageKey("cat"), null)
  assert.equal(parsePageKey("other:cat"), null)
  assert.equal(parsePageKey("picture:"), null)
})

test("tapping a page adds it at the end and tapping again takes it out", () => {
  const added = togglePage(["a", "b"], "c", 24)
  assert.deepEqual(added, ["a", "b", "c"])
  assert.deepEqual(togglePage(added, "b", 24), ["a", "c"])
})

test("a full book refuses another page", () => {
  assert.deepEqual(togglePage(["a", "b"], "c", 2), ["a", "b"])
  assert.deepEqual(togglePage(["a", "b"], "a", 2), ["b"])
})

test("pages move left and right and stay put at the ends", () => {
  assert.deepEqual(movePage(["a", "b", "c"], 0, 1), ["b", "a", "c"])
  assert.deepEqual(movePage(["a", "b", "c"], 2, -1), ["a", "c", "b"])
  assert.deepEqual(movePage(["a", "b", "c"], 0, -1), ["a", "b", "c"])
  assert.deepEqual(movePage(["a", "b", "c"], 2, 1), ["a", "b", "c"])
  assert.deepEqual(movePage(["a", "b", "c"], 7, 1), ["a", "b", "c"])
})

test("removing a page by position keeps the others in order", () => {
  assert.deepEqual(removePageAt(["a", "b", "c"], 1), ["a", "c"])
  assert.deepEqual(removePageAt(["a"], 3), ["a"])
})

test("the cover falls back to the first page when its picture was taken out", () => {
  assert.equal(coverPageFor(["a", "b"], "b"), "b")
  assert.equal(coverPageFor(["a", "b"], "z"), "a")
  assert.equal(coverPageFor([], null), null)
})

test("a book needs the minimum number of pages", () => {
  assert.equal(isBookReady(["a"], AppConfig.coloringBook.minPages), false)
  assert.equal(isBookReady(["a", "b"], AppConfig.coloringBook.minPages), true)
  assert.equal(sheetCount(3, true), 5)
  assert.equal(sheetCount(3, false), 4)
})

test("the cover title defaults from the child's name", () => {
  assert.equal(defaultTitle("", templates), "My coloring book")
  assert.equal(defaultTitle("  Mia ", templates), "Mia's coloring book")
  assert.equal(coverTitle("  ", "Mia", templates), "Mia's coloring book")
  assert.equal(coverTitle(" Dinosaurs! ", "Mia", templates), "Dinosaurs!")
  assert.equal(clampText("abcdef", 3), "abc")
})

test("a picture keeps its shape inside a box", () => {
  assert.deepEqual(containBox({ x: 0, y: 0, width: 100, height: 50 }, 1), { x: 25, y: 0, width: 50, height: 50 })
  assert.deepEqual(containBox({ x: 10, y: 10, width: 40, height: 100 }, 2), { x: 10, y: 50, width: 40, height: 20 })
})

test("the picture fills the page width inside the margins on both paper sizes", () => {
  for (const paper of [a4, letter]) {
    const area = pictureArea(paper, layout)
    assert.ok(Math.abs(area.width - (paper.width - layout.margin * 2)) < 1e-9)
    assert.equal(area.width, area.height)
    assert.ok(area.y >= layout.margin)
    assert.ok(area.y + area.height <= paper.height - layout.margin)
    assert.ok(Math.abs(area.x + area.width / 2 - paper.width / 2) < 1e-9)
  }
})

test("long text shrinks to fit but never below the minimum", () => {
  assert.equal(fitTextSize("Hi", 100, 20, layout), 20)
  const long = fitTextSize("A very long coloring book title indeed", 100, 20, layout)
  assert.ok(long < 20 && long * 38 * layout.charWidth <= 100 + 1e-9)
  assert.equal(fitTextSize("x".repeat(500), 100, 20, layout), layout.minTextSize)
})

test("A4 at 150 dpi is 1240 by 1754 pixels", () => {
  assert.deepEqual(sheetPixels(a4, 150), { width: 1240, height: 1754 })
})

const content = (belongs: boolean): BookContent => ({
  paper: a4,
  title: "Mia's coloring book",
  byline: "by Mia",
  cover: "cat.svg",
  colors: { background: "#ff0", panel: "#fff", title: "#000", ink: "#111", paper: "#fff", line: "#000" },
  belongsTo: belongs ? { label: "This book belongs to", name: "" } : null,
  pages: [
    { key: "picture:cat", image: "cat.svg" },
    { key: "picture:dog", image: "dog.svg" }
  ]
})

test("the book starts with the cover, then the name page, then every picture in order", () => {
  const sheets = buildSheets(content(true), layout)
  assert.deepEqual(
    sheets.map((sheet) => sheet.kind),
    ["cover", "belongs", "page", "page"]
  )
  const images = sheets.flatMap((sheet) => sheet.items.flatMap((item) => (item.kind === "image" ? [item.src] : [])))
  assert.deepEqual(images, ["cat.svg", "cat.svg", "dog.svg"])
  assert.equal(new Set(sheets.map((sheet) => sheet.key)).size, sheets.length)
  assert.equal(buildSheets(content(false), layout).length, 3)
})

test("everything on every sheet stays on the paper", () => {
  for (const sheet of buildSheets(content(true), layout)) {
    for (const item of sheet.items) {
      const height = item.kind === "rule" ? item.thickness : item.height
      assert.ok(item.x >= 0 && item.y >= 0, `${sheet.key} ${item.kind}`)
      assert.ok(item.x + item.width <= a4.width + 1e-9, `${sheet.key} ${item.kind}`)
      assert.ok(item.y + height <= a4.height + 1e-9, `${sheet.key} ${item.kind}`)
    }
  }
})
