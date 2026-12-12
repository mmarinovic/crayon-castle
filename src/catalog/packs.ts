import type { ThemeId } from "../domain/picture.ts"
import type { ThemeFilter } from "../domain/preferences.ts"
import { Categories } from "../generated/catalog.ts"
import { packName, packWords } from "../i18n/content.ts"
import { textFor } from "../i18n/text.ts"
import type { Text } from "../i18n/text.ts"

const English = textFor("en")

export interface ThemeLabel {
  readonly id: ThemeFilter
  readonly label: string
}

const dayOfYear = (monthDay: string): number => {
  const [month = 0, day = 0] = monthDay.split("-").map(Number)
  return month * 100 + day
}

export const isInSeason = (season: { readonly from: string; readonly to: string } | null, today: Date): boolean => {
  if (season === null) {
    return false
  }
  const from = dayOfYear(season.from)
  const to = dayOfYear(season.to)
  const now = (today.getMonth() + 1) * 100 + today.getDate()
  return from <= to ? now >= from && now <= to : now >= from || now <= to
}

const today = new Date()
const seasonal = Categories.filter((category) => isInSeason(category.season, today))
const regular = Categories.filter((category) => !isInSeason(category.season, today))

export const themeLabels = (text: Text): ReadonlyArray<ThemeLabel> => [
  { id: "all", label: text.strings.ui.homeLabel },
  ...seasonal.map((category) => ({ id: category.id, label: packName(category, text.language) })),
  { id: "mine", label: text.strings.ui.myColoring },
  { id: "custom", label: text.strings.ui.myPictures },
  ...regular.map((category) => ({ id: category.id, label: packName(category, text.language) }))
]

export const ThemeIds: ReadonlyArray<ThemeFilter> = [
  "all",
  ...seasonal.map((category) => category.id),
  "mine",
  "custom",
  ...regular.map((category) => category.id)
]

export const SeasonalThemes: ReadonlyArray<ThemeFilter> = seasonal.map((category) => category.id)

export const SeasonalPacks: ReadonlyArray<(typeof Categories)[number]> = seasonal

export const themeWords = (theme: ThemeId, text: Text): ReadonlyArray<string> => {
  if (theme === "custom") {
    return [
      ...tokenizeLabel(text.strings.ui.myPictures),
      ...new Set([
        ...tokenizeLabel(English.strings.ui.searchMineWords),
        ...tokenizeLabel(text.strings.ui.searchMineWords)
      ])
    ]
  }
  const category = Categories.find((candidate) => candidate.id === theme)
  return category ? [packName(category, text.language), category.label, ...packWords(category, text.language)] : []
}

const tokenizeLabel = (label: string): ReadonlyArray<string> => label.toLowerCase().split(/\s+/)

export const PackCovers: Partial<Record<ThemeId, string>> = Object.fromEntries(
  Categories.map((category) => [category.id, category.cover])
)
