import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  alphabetOf,
  firstLetter,
  letterPaintLevel,
  letterWords,
  makeLetterRound,
  paintableLetters,
  shownLetter,
  startsWithLetter
} from "../src/engine/letter-paint.ts"
import type { LanguageCode } from "../src/generated/locales.ts"
import { LanguageCodes } from "../src/generated/locales.ts"
import { textFor } from "../src/i18n/text.ts"

const levels = AppConfig.letterPaint.levels.length
const seeds = Array.from({ length: 40 }, (_, index) => index * 104_729 + 11)

const lettersOf = (language: LanguageCode) => {
  const text = textFor(language)
  const alphabet = alphabetOf(text.strings.games["letter-paint"].alphabet)
  return { alphabet, words: letterWords(text.strings.crayons, alphabet, language) }
}

test("the first letter knows a language's own letters and digraphs", () => {
  const croatian = alphabetOf("A B C Č Ć D Dž Đ E F G H I J K L Lj M N Nj O P R S Š T U V Z Ž")
  assert.equal(firstLetter("Ljubičasta", croatian, "hr"), "Lj")
  assert.equal(firstLetter("Žuta", croatian, "hr"), "Ž")
  assert.equal(firstLetter("Zelena", croatian, "hr"), "Z")
  assert.equal(firstLetter("Crvena", croatian, "hr"), "C")
  assert.equal(firstLetter("Čokoladna", croatian, "hr"), "Č")
  assert.equal(firstLetter("Red", alphabetOf("A B R"), "en"), "R")
  assert.equal(firstLetter("ölig", alphabetOf("A B"), "en"), "Ö")
})

test("Croatian colors paint C, Ž and Lj, and letters with no color word are skipped", () => {
  const { alphabet, words } = lettersOf("hr")
  const letters = paintableLetters(words, alphabet)
  assert.ok(letters.includes("C"))
  assert.ok(letters.includes("Ž"))
  assert.ok(letters.includes("Lj"))
  assert.ok(!letters.includes("Đ"))
  assert.ok(!letters.includes("Nj"))
  assert.ok(letters.every((letter) => words.some((word) => word.letter === letter)))
  assert.ok(startsWithLetter(words, "C", "red"))
  assert.ok(startsWithLetter(words, "Ž", "yellow"))
  assert.ok(!startsWithLetter(words, "C", "yellow"))
})

test("English colors paint R with red and never offer X", () => {
  const { alphabet, words } = lettersOf("en")
  const letters = paintableLetters(words, alphabet)
  assert.ok(startsWithLetter(words, "R", "red"))
  assert.ok(!letters.includes("X"))
})

test("every round has the level's crayons and exactly one starts with the letter", () => {
  for (const language of LanguageCodes) {
    const { alphabet, words } = lettersOf(language)
    for (let level = 1; level <= levels; level++) {
      const spec = letterPaintLevel(level)
      for (const seed of seeds) {
        const round = makeLetterRound(level, seed, words, alphabet, [])
        assert.equal(round.crayons.length, spec.crayons)
        assert.equal(new Set(round.crayons).size, spec.crayons)
        assert.equal(round.crayons.filter((color) => startsWithLetter(words, round.letter, color)).length, 1)
      }
    }
  }
})

test("a round avoids the letters painted just before", () => {
  const { alphabet, words } = lettersOf("hr")
  for (const seed of seeds) {
    assert.ok(!["C", "Ž", "Lj"].includes(makeLetterRound(1, seed, words, alphabet, ["C", "Ž", "Lj"]).letter))
  }
})

test("higher levels show the small letter", () => {
  assert.equal(shownLetter("Lj", false, "hr"), "Lj")
  assert.equal(shownLetter("Lj", true, "hr"), "lj")
  assert.equal(letterPaintLevel(1).lowercase, false)
  assert.equal(letterPaintLevel(levels).lowercase, true)
})
