import assert from "node:assert/strict"
import { test } from "bun:test"
import { detectLanguage, fill, plural, textFor } from "../src/i18n/text.ts"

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
