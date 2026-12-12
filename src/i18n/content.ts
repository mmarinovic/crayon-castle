import type { Picture } from "../domain/picture.ts"
import type { LanguageCode } from "../generated/locales.ts"

export const pictureName = (picture: Picture, language: LanguageCode): string =>
  picture.translations[language]?.name ?? picture.name

export const pictureFinish = (picture: Picture, language: LanguageCode): string | null =>
  picture.finish === null ? null : (picture.translations[language]?.finish ?? picture.finish)

export const pictureTags = (picture: Picture, language: LanguageCode): ReadonlyArray<string> => [
  ...picture.tags,
  ...(picture.translations[language]?.tags ?? [])
]

export interface PackText {
  readonly label: string
  readonly description: string
  readonly words: ReadonlyArray<string>
  readonly translations: Readonly<
    Record<
      string,
      {
        readonly name?: string
        readonly description?: string
        readonly words?: ReadonlyArray<string>
      }
    >
  >
}

export const packName = (pack: PackText, language: LanguageCode): string =>
  pack.translations[language]?.name ?? pack.label

export const packDescription = (pack: PackText, language: LanguageCode): string =>
  pack.translations[language]?.description ?? pack.description

export const packWords = (pack: PackText, language: LanguageCode): ReadonlyArray<string> => [
  ...pack.words,
  ...(pack.translations[language]?.words ?? [])
]
