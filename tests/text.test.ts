import assert from "node:assert/strict"
import { test } from "bun:test"
import { detectLanguage, fill, linkedLanguage, plural, textFor } from "../src/i18n/text.ts"

test("placeholders are filled in and unknown ones are left alone", () => {
  assert.equal(fill("Color the {name}", { name: "cat" }), "Color the cat")
  assert.equal(fill("{missing} stays", {}), "{missing} stays")
})

test("English and Croatian pick the right plural form", () => {
  const en = textFor("en")
  assert.equal(plural(en, en.strings.ui.pictureCount, 1), "1 picture")
  assert.equal(plural(en, en.strings.ui.pictureCount, 5), "5 pictures")
  const hr = textFor("hr")
  assert.equal(plural(hr, hr.strings.ui.pictureCount, 1), "1 slika")
  assert.equal(plural(hr, hr.strings.ui.pictureCount, 3), "3 slike")
  assert.equal(plural(hr, hr.strings.ui.pictureCount, 5), "5 slika")
  assert.equal(plural(hr, hr.strings.ui.pictureCount, 21), "21 slika")
})

test("the browser's language picks a language the app has, or English", () => {
  assert.equal(detectLanguage(["hr-HR", "en-US"]), "hr")
  assert.equal(detectLanguage(["de-DE", "hr"]), "hr")
  assert.equal(detectLanguage(["de-DE", "fr"]), "en")
  assert.equal(detectLanguage([]), "en")
})

test("a ?lang= link picks a language the app has, and ignores anything else", () => {
  assert.equal(linkedLanguage("?lang=hr"), "hr")
  assert.equal(linkedLanguage("?lang=HR-hr&x=1"), "hr")
  assert.equal(linkedLanguage("?x=1&lang=en"), "en")
  assert.equal(linkedLanguage("?lang=de"), undefined)
  assert.equal(linkedLanguage("?lang="), undefined)
  assert.equal(linkedLanguage(""), undefined)
})
