import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { parse as parseYaml } from "yaml"
import { checkLocale, isMessages, typeOf } from "./lib/locales.ts"
import type { Messages } from "./lib/locales.ts"

const folder = new URL("../locales/", import.meta.url)
const target = new URL("../src/generated/locales.ts", import.meta.url)
const First = ["en", "hr"]
const CodePattern = /^[a-z]{2,3}(?:-[A-Z]{2})?$/

const files = (await readdir(folder)).filter((file) => file.endsWith(".yml"))
const rank = (code: string) => (First.includes(code) ? First.indexOf(code) : First.length)
const codes = files.map((file) => file.replace(/\.yml$/, "")).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))

const read = async (code: string): Promise<Messages | null> => {
  const parsed: unknown = parseYaml(await readFile(new URL(`${code}.yml`, folder), "utf8"))
  return isMessages(parsed) ? parsed : null
}
const english = await read("en")
if (english === null) {
  console.error("locales/en.yml must be a YAML map")
  process.exit(1)
}

const problems: Array<string> = []
const merged: Record<string, Messages> = {}
for (const code of codes) {
  if (!CodePattern.test(code)) {
    problems.push(`locales/${code}.yml: name the file with a language code, such as hr.yml or pt-BR.yml`)
    continue
  }
  const check = checkLocale(english, await read(code), code)
  problems.push(...check.problems.map((problem) => `locales/${code}.yml: ${problem}`))
  if (check.missing.length > 0 && code !== "en") {
    console.warn(
      `locales/${code}.yml: ${check.missing.length} texts are missing and show in English: ${check.missing.slice(0, 8).join(", ")}${check.missing.length > 8 ? ", …" : ""}`
    )
  }
  merged[code] = check.merged
}

if (problems.length > 0) {
  console.error(
    `Some languages need a fix:\n\n${problems.map((problem) => `  ${problem}`).join("\n")}\n\nSee locales/README.md.`
  )
  process.exit(1)
}

const languages = codes.map((code) => ({ code, name: String(merged[code]?.name ?? code) }))
const { name: _, ...shape } = english
await mkdir(new URL(".", target), { recursive: true })
await writeFile(
  target,
  [
    `export const LanguageCodes = ${JSON.stringify(codes)} as const`,
    `export type LanguageCode = (typeof LanguageCodes)[number]`,
    ``,
    `export interface Plural {`,
    `  readonly zero?: string`,
    `  readonly one?: string`,
    `  readonly two?: string`,
    `  readonly few?: string`,
    `  readonly many?: string`,
    `  readonly other: string`,
    `}`,
    ``,
    `export interface UiStrings ${typeOf(shape as Messages)}`,
    ``,
    `export const Languages: ReadonlyArray<{ readonly code: LanguageCode; readonly name: string }> = ${JSON.stringify(languages)}`,
    ``,
    `export const Strings: Readonly<Record<LanguageCode, UiStrings>> = ${JSON.stringify(
      Object.fromEntries(
        codes.map((code) => [
          code,
          Object.fromEntries(Object.entries(merged[code] ?? {}).filter(([key]) => key !== "name"))
        ])
      )
    )}`,
    ``
  ].join("\n")
)
console.log(`locales: ${codes.join(", ")}`)
