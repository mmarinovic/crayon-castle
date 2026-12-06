import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { ColorWordIds } from "../src/constants/color-names.ts"
import { notRecent } from "../src/engine/fresh-pick.ts"
import { colorWordsLevel, isTarget, makeColorWordsRound, otherLanguage } from "../src/engine/color-words.ts"
import { LanguageCodes } from "../src/generated/locales.ts"
import { textFor } from "../src/i18n/text.ts"

const levels = AppConfig.colorWords.levels.length
const seeds = Array.from({ length: 40 }, (_, index) => index * 7919 + 3)

test("every round offers distinct colors from the level's pool, with the target among them", () => {
  for (let level = 1; level <= levels; level++) {
    const spec = colorWordsLevel(level)
    const pool = new Set<string>(ColorWordIds.slice(0, spec.pool))
    for (const seed of seeds) {
      const round = makeColorWordsRound(level, seed, [])
      assert.equal(round.choices.length, spec.choices)
      assert.equal(new Set(round.choices).size, spec.choices)
      assert.ok(round.choices.includes(round.target))
      assert.ok(round.choices.every((color) => pool.has(color)))
      assert.equal(round.choices.filter((color) => isTarget(round, color)).length, 1)
    }
  }
})

test("the same seed deals the same round", () => {
  assert.deepEqual(makeColorWordsRound(3, 42, []), makeColorWordsRound(3, 42, []))
})

test("a round avoids the targets asked just before", () => {
  for (const seed of seeds) {
    const recent = ["red", "blue", "green"] as const
    assert.ok(!recent.some((color) => color === makeColorWordsRound(2, seed, recent).target))
  }
})

test("the second language is the other language of the app", () => {
  assert.equal(otherLanguage("en", LanguageCodes), "hr")
  assert.equal(otherLanguage("hr", LanguageCodes), "en")
  assert.equal(otherLanguage("en", ["en"]), "en")
})

test("a fresh pick drops the oldest recent items until something is left", () => {
  assert.deepEqual(notRecent(["a", "b", "c"], ["a", "b"], 2), ["c"])
  assert.deepEqual(notRecent(["a", "b"], ["a", "b"], 2), ["a"])
  assert.deepEqual(notRecent(["a", "b"], ["b", "a"], 0), ["a", "b"])
})

test("every color word has a name in every language", () => {
  for (const code of LanguageCodes) {
    for (const color of ColorWordIds) {
      assert.ok(textFor(code).strings.crayons[color].length > 0)
    }
  }
})
