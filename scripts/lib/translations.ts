import { readdirSync } from "node:fs"
import { Schema } from "effect"

const LanguageKey = /^[a-z]{2,3}(?:-[A-Z]{2})?$/

export const PictureTranslation = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  tags: Schema.optionalKey(Schema.Array(Schema.String)),
  finish: Schema.optionalKey(Schema.String)
})
export type PictureTranslation = typeof PictureTranslation.Type

export const PackTranslation = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  description: Schema.optionalKey(Schema.String),
  words: Schema.optionalKey(Schema.Array(Schema.String))
})
export type PackTranslation = typeof PackTranslation.Type

export const languageCodes: ReadonlyArray<string> = readdirSync(new URL("../../locales/", import.meta.url))
  .filter((file) => file.endsWith(".yml"))
  .map((file) => file.replace(/\.yml$/, ""))
  .filter((code) => code !== "en")

export const readTranslations = <A>(
  parsed: unknown,
  schema: Schema.Codec<A>,
  fields: string,
  problem: (message: string) => void
) => {
  const entries: Array<readonly [string, A]> = []
  if (typeof parsed !== "object" || parsed === null) {
    return Object.fromEntries(entries)
  }
  const decode = Schema.decodeUnknownOption(schema)
  for (const [key, value] of Object.entries(parsed)) {
    if (!LanguageKey.test(key)) {
      continue
    }
    if (!languageCodes.includes(key)) {
      problem(
        key === "en"
          ? "English goes in the main fields, not in an en: block"
          : `there is no locales/${key}.yml, so ${key}: is not a language yet`
      )
      continue
    }
    const decoded = decode(value)
    if (decoded._tag === "Some") {
      entries.push([key, decoded.value])
    } else {
      problem(`${key}: may only have ${fields}`)
    }
  }
  return Object.fromEntries(entries)
}
