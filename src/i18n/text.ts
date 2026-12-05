import type { SaveFailureReason } from "../domain/host.ts"
import { LanguageCodes, Strings } from "../generated/locales.ts"
import type { LanguageCode, Plural, UiStrings } from "../generated/locales.ts"

export type { LanguageCode }

export interface Text {
  readonly language: LanguageCode
  readonly strings: UiStrings
}

export const textFor = (language: LanguageCode): Text => ({ language, strings: Strings[language] })

const isLanguageCode = (value: string): value is LanguageCode => LanguageCodes.some((code) => code === value)

export const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  template.replaceAll(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole))

const pluralRules = new Map<LanguageCode, Intl.PluralRules>()

const pluralRulesFor = (language: LanguageCode): Intl.PluralRules => {
  const known = pluralRules.get(language)
  if (known !== undefined) {
    return known
  }
  const rules = new Intl.PluralRules(language)
  pluralRules.set(language, rules)
  return rules
}

export const plural = (
  text: Text,
  forms: Plural,
  count: number,
  values: Readonly<Record<string, string | number>> = {}
): string => {
  const form = pluralRulesFor(text.language).select(count)
  return fill(forms[form] ?? forms.other, { count, ...values })
}

const matchLanguage = (tag: string): LanguageCode | undefined => {
  if (isLanguageCode(tag)) {
    return tag
  }
  const base = tag.split("-")[0] ?? ""
  return LanguageCodes.find((code) => code === base || code.split("-")[0] === base)
}

export const detectLanguage = (preferred: ReadonlyArray<string>): LanguageCode => {
  for (const tag of preferred) {
    const match = matchLanguage(tag)
    if (match !== undefined) {
      return match
    }
  }
  return "en"
}

export const LanguageLinkParam = "lang"

export const linkedLanguage = (search: string): LanguageCode | undefined => {
  const tag = new URLSearchParams(search).get(LanguageLinkParam)
  return tag === null ? undefined : matchLanguage(tag.toLowerCase())
}

export const saveNotice = (text: Text, reason: SaveFailureReason): string =>
  reason === "declined"
    ? text.strings.ui.saveDeclined
    : reason === "busy"
      ? text.strings.ui.saveBusy
      : text.strings.ui.saveUnavailable
