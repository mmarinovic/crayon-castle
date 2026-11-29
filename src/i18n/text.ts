import type { SaveFailureReason } from "../domain/host.ts"
import { LanguageCodes, Strings } from "../generated/locales.ts"
import type { LanguageCode, Plural, UiStrings } from "../generated/locales.ts"

export type { LanguageCode, UiStrings }

export interface Text {
  readonly language: LanguageCode
  readonly strings: UiStrings
}

export const textFor = (language: LanguageCode): Text => ({ language, strings: Strings[language] })

export const isLanguageCode = (value: string): value is LanguageCode => LanguageCodes.some((code) => code === value)

export const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  template.replaceAll(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole))

export const plural = (
  text: Text,
  forms: Plural,
  count: number,
  values: Readonly<Record<string, string | number>> = {}
): string => {
  const form = new Intl.PluralRules(text.language).select(count)
  return fill(forms[form] ?? forms.other, { count, ...values })
}

export const detectLanguage = (preferred: ReadonlyArray<string>): LanguageCode => {
  for (const tag of preferred) {
    if (isLanguageCode(tag)) {
      return tag
    }
    const base = tag.split("-")[0] ?? ""
    const match = LanguageCodes.find((code) => code === base || code.split("-")[0] === base)
    if (match) {
      return match
    }
  }
  return "en"
}

export const saveNotice = (text: Text, reason: SaveFailureReason): string =>
  reason === "declined"
    ? text.strings.ui.saveDeclined
    : reason === "busy"
      ? text.strings.ui.saveBusy
      : text.strings.ui.saveUnavailable
