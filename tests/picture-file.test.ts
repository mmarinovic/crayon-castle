import assert from "node:assert/strict"
import { test } from "bun:test"
import { readPictureFile } from "../scripts/lib/picture-file.ts"

const file = (body: string, metadata = "tags: [forest, apple]") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <title>Happy Snail</title>
  <metadata>
    ${metadata}
  </metadata>
  ${body}
</svg>`

const read = (source: string, name = "pictures/garden/happy-snail.svg") =>
  readPictureFile({ file: name, source, pack: "garden" })
const messages = (source: string) =>
  read(source)
    .problems.map((problem) => problem.message)
    .join("\n")

test("a valid file becomes a picture in the pack of its folder", () => {
  const { entry, problems } = read(file(`<circle cx="200" cy="200" r="80"/>`))
  assert.deepEqual(problems, [])
  assert.deepEqual(entry, {
    id: "happy-snail",
    name: "Happy Snail",
    theme: "garden",
    level: "simple",
    tags: ["forest", "apple"],
    svg: `<circle cx="200" cy="200" r="80"/>`,
    guide: null,
    finish: null,
    added: null,
    translations: {}
  })
})

test("added keeps the day a picture joined, and rejects other formats", () => {
  assert.equal(read(file(`<circle r="5"/>`, 'added: "2026-12-09"')).entry?.added, "2026-12-09")
  assert.match(messages(file(`<circle r="5"/>`, "added: last week")), /added must be a date as YYYY-MM-DD/)
})

test("metadata is optional", () => {
  const { entry } = read(file(`<circle cx="200" cy="200" r="80"/>`, "author: someone"))
  assert.equal(entry?.level, "simple")
  assert.deepEqual(entry?.tags, [])
})

test("colored fills are rejected so children can color the picture", () => {
  assert.match(messages(file(`<circle r="5" fill="#ff0000"/>`)), /black lines with white or no fill/)
})

test("a missing title, a wrong size and scripts are all reported", () => {
  const source = `<svg viewBox="0 0 100 100"><script>alert(1)</script></svg>`
  const text = messages(source)
  assert.match(text, /<title>/)
  assert.match(text, /viewBox="0 0 400 400"/)
  assert.match(text, /scripts are not allowed/)
})

test("file names must be lowercase words joined by dashes", () => {
  assert.match(
    read(file(`<circle r="5"/>`), "pictures/garden/Happy Snail.svg").problems[0]?.message ?? "",
    /lowercase words/
  )
})

test("level defaults to simple and rejects unknown values", () => {
  assert.equal(read(file(`<circle r="5"/>`, "level: detailed")).entry?.level, "detailed")
  assert.match(messages(file(`<circle r="5"/>`, "level: hard")), /level must be one of simple, detailed/)
})

test("a broken file is reported as invalid SVG with its line", () => {
  assert.match(messages(file(`<path d="M0 0 <circle r="5"/>`)), /not valid SVG.*line/)
})

test("a guide group is kept apart from the drawing, with the finish hint", () => {
  const source = file(
    `<circle cx="200" cy="200" r="80"/><g id="guide" transform="translate(10 0)"><path d="M100 100 L150 150"/></g>`,
    "finish: Draw the snail's shell"
  )
  const { entry, problems } = read(source)
  assert.deepEqual(problems, [])
  assert.equal(entry?.svg, `<circle cx="200" cy="200" r="80"/>`)
  assert.equal(entry?.guide, `<g transform="translate(10 0)"><path d="M100 100 L150 150"/></g>`)
  assert.equal(entry?.finish, "Draw the snail's shell")
})

test("a guide group can't hold other groups", () => {
  assert.match(
    messages(file(`<circle cx="200" cy="200" r="80"/><g id="guide"><g><path d="M1 1 L2 2"/></g></g>`)),
    /guide/
  )
})

test("a block per language translates the name, tags and finish hint", () => {
  const { entry, problems } = read(
    file(
      `<circle cx="200" cy="200" r="80"/>`,
      "tags: [snail]\n    hr:\n      name: Veseli puž\n      tags: [puž, kućica]"
    )
  )
  assert.deepEqual(problems, [])
  assert.deepEqual(entry?.translations, { hr: { name: "Veseli puž", tags: ["puž", "kućica"] } })
})

test("a block for a language without a locale file is a problem", () => {
  assert.match(messages(file(`<circle cx="200" cy="200" r="80"/>`, "xx:\n      name: Snail")), /locales\/xx\.yml/)
})
