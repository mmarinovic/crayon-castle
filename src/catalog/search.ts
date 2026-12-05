import { AppConfig } from "../config.ts"
import { themeWords } from "./packs.ts"
import { pictureName, pictureTags } from "../i18n/content.ts"
import { textFor } from "../i18n/text.ts"
import type { Text } from "../i18n/text.ts"
import type { Picture } from "../domain/picture.ts"

export interface SearchHit {
  readonly picture: Picture
  readonly score: number
}

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/g, "")
    .replaceAll("đ", "d")
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim()

const English = textFor("en")

const tokenize = (text: string): ReadonlyArray<string> => normalize(text).split(" ").filter(Boolean)

export const editDistance = (a: string, b: string): number => {
  const rows = a.length + 1
  const columns = b.length + 1
  const table = new Int32Array(rows * columns)
  const at = (row: number, column: number): number => table[row * columns + column] ?? 0
  for (let row = 0; row < rows; row++) {
    table[row * columns] = row
  }
  for (let column = 0; column < columns; column++) {
    table[column] = column
  }
  for (let row = 1; row < rows; row++) {
    for (let column = 1; column < columns; column++) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1
      let best = Math.min(at(row - 1, column) + 1, at(row, column - 1) + 1, at(row - 1, column - 1) + cost)
      if (row > 1 && column > 1 && a[row - 1] === b[column - 2] && a[row - 2] === b[column - 1]) {
        best = Math.min(best, at(row - 2, column - 2) + 1)
      }
      table[row * columns + column] = best
    }
  }
  return at(a.length, b.length)
}

const isSubsequence = (needle: string, haystack: string): boolean => {
  let index = 0
  for (const character of haystack) {
    if (character === needle[index]) {
      index++
    }
  }
  return index === needle.length
}

const allowedTypos = (term: string): number =>
  term.length >= AppConfig.search.twoTyposFrom ? 2 : term.length >= AppConfig.search.oneTypoFrom ? 1 : 0

const scoreTerm = (term: string, word: string): number => {
  const weights = AppConfig.search.weights
  if (word === term) {
    return weights.exact
  }
  if (word.startsWith(term)) {
    return weights.prefix
  }
  if (word.includes(term)) {
    return weights.contains
  }
  const typos = allowedTypos(term)
  if (typos > 0 && editDistance(term, word.slice(0, term.length + typos)) <= typos) {
    return weights.typo
  }
  if (term.length >= AppConfig.search.subsequenceFrom && isSubsequence(term, word)) {
    return weights.subsequence
  }
  return 0
}

interface SearchEntry {
  readonly picture: Picture
  readonly nameWords: ReadonlyArray<string>
  readonly tagWords: ReadonlyArray<string>
  readonly extraWords: ReadonlyArray<string>
}

const levelWords = (picture: Picture, text: Text): ReadonlyArray<string> => {
  const key = picture.level === "detailed" ? "searchDetailedWords" : "searchSimpleWords"
  return [...new Set([...tokenize(English.strings.ui[key]), ...tokenize(text.strings.ui[key])])]
}

const entryFor = (picture: Picture, text: Text): SearchEntry => ({
  picture,
  nameWords: [...new Set([...tokenize(pictureName(picture, text.language)), ...tokenize(picture.name)])],
  tagWords: [...pictureTags(picture, text.language).flatMap(tokenize), ...levelWords(picture, text)],
  extraWords: themeWords(picture.theme, text).flatMap(tokenize)
})

const bestScore = (term: string, words: ReadonlyArray<string>): number =>
  words.reduce((best, word) => Math.max(best, scoreTerm(term, word)), 0)

export const searchPictures = (
  pictures: ReadonlyArray<Picture>,
  query: string,
  text: Text
): ReadonlyArray<SearchHit> => {
  const terms = tokenize(query)
  if (terms.length === 0) {
    return []
  }
  return pictures
    .flatMap((candidate) => {
      const { picture, nameWords, tagWords, extraWords } = entryFor(candidate, text)
      const scores = terms.map((term) =>
        Math.max(
          bestScore(term, nameWords),
          bestScore(term, tagWords) * AppConfig.search.weights.tagFactor,
          bestScore(term, extraWords) * AppConfig.search.weights.themeFactor
        )
      )
      return scores.every((score) => score > 0)
        ? [{ picture, score: scores.reduce((sum, score) => sum + score, 0) }]
        : []
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.picture.name.length - b.picture.name.length ||
        a.picture.name.localeCompare(b.picture.name)
    )
}
