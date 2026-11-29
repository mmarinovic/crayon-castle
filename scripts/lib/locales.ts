export const PluralForms = ["zero", "one", "two", "few", "many", "other"] as const

export type Messages = { readonly [key: string]: string | Messages }

export interface LocaleCheck {
  readonly problems: ReadonlyArray<string>
  readonly missing: ReadonlyArray<string>
  readonly merged: Messages
}

export const isMessages = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export const isPlural = (value: Messages): boolean =>
  "other" in value && Object.keys(value).every((key) => PluralForms.some((form) => form === key))

const placeholders = (text: string): string =>
  [...text.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1] ?? "")
    .sort((a, b) => a.localeCompare(b))
    .join(",")

const placeholdersOf = (value: string | Messages): string =>
  typeof value === "string"
    ? placeholders(value)
    : [
        ...new Set(
          Object.values(value).flatMap((form) => (typeof form === "string" ? placeholders(form).split(",") : []))
        )
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .join(",")

export const checkLocale = (reference: Messages, locale: unknown, code: string): LocaleCheck => {
  const problems: Array<string> = []
  const missing: Array<string> = []
  const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories

  const walk = (english: Messages, translated: unknown, path: string) => {
    const own = isMessages(translated) ? translated : {}
    for (const key of Object.keys(own)) {
      if (!(key in english)) {
        problems.push(`${path}${key} is not a key in en.yml`)
      }
    }
    const entries: Array<readonly [string, string | Messages]> = []
    for (const [key, value] of Object.entries(english)) {
      const here = `${path}${key}`
      const mine = own[key]
      if (typeof value === "string") {
        if (typeof mine === "string" && mine.trim().length > 0) {
          if (placeholders(mine) !== placeholders(value)) {
            problems.push(`${here} must use the same {placeholders} as English: ${placeholders(value) || "none"}`)
          }
          entries.push([key, mine])
        } else {
          if (mine !== undefined) {
            problems.push(`${here} must be text`)
          }
          missing.push(here)
          entries.push([key, value])
        }
      } else if (isPlural(value)) {
        if (isMessages(mine) && isPlural(mine)) {
          if (placeholdersOf(mine) !== placeholdersOf(value)) {
            problems.push(`${here} must use the same {placeholders} as English: ${placeholdersOf(value) || "none"}`)
          }
          const absent = categories.filter((form) => !(form in mine) && form !== "other")
          if (absent.length > 0) {
            missing.push(`${here} (${absent.join(", ")})`)
          }
          entries.push([key, mine])
        } else {
          if (mine !== undefined) {
            problems.push(`${here} must list plural forms, such as one and other`)
          }
          missing.push(here)
          entries.push([key, value])
        }
      } else {
        entries.push([key, walk(value, mine, `${here}.`)])
      }
    }
    return Object.fromEntries(entries)
  }

  if (!isMessages(locale) || typeof locale.name !== "string") {
    return { problems: ["add name: with the language's own name, such as Hrvatski"], missing, merged: reference }
  }
  return { problems, missing, merged: walk(reference, locale, "") }
}

const quote = (key: string): string => (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key) ? key : JSON.stringify(key))

export const typeOf = (messages: Messages, indent = "  "): string =>
  `{\n${Object.entries(messages)
    .map(([key, value]) => {
      const type = typeof value === "string" ? "string" : isPlural(value) ? "Plural" : typeOf(value, `${indent}  `)
      return `${indent}readonly ${quote(key)}: ${type}`
    })
    .join("\n")}\n${indent.slice(2)}}`
