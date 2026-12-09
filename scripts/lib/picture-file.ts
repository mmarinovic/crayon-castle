import { Schema } from "effect"
import { XMLValidator } from "fast-xml-parser"
import { parse as parseYaml } from "yaml"
import { PictureTranslation, readTranslations } from "./translations.ts"

const ViewBox = "0 0 400 400"
const Levels = ["simple", "detailed"] as const

export interface Problem {
  readonly file: string
  readonly message: string
}

const MonthDay = Schema.String.check(Schema.isPattern(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/))
const AddedDay = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export const Pack = Schema.Struct({
  name: Schema.String,
  description: Schema.optionalKey(Schema.String),
  author: Schema.optionalKey(Schema.String),
  order: Schema.optionalKey(Schema.Number),
  words: Schema.optionalKey(Schema.Array(Schema.String)),
  season: Schema.optionalKey(Schema.Struct({ from: MonthDay, to: MonthDay })),
  cover: Schema.optionalKey(Schema.String)
})
export type Pack = typeof Pack.Type

const Metadata = Schema.Struct({
  level: Schema.optionalKey(Schema.Literals(Levels)),
  tags: Schema.optionalKey(Schema.Array(Schema.String)),
  author: Schema.optionalKey(Schema.String),
  finish: Schema.optionalKey(Schema.String),
  added: Schema.optionalKey(Schema.String.check(Schema.isPattern(AddedDay)))
})

export interface PictureEntry {
  readonly id: string
  readonly name: string
  readonly theme: string
  readonly level: (typeof Levels)[number]
  readonly tags: ReadonlyArray<string>
  readonly svg: string
  readonly guide: string | null
  readonly finish: string | null
  readonly added: string | null
  readonly translations: Readonly<Record<string, PictureTranslation>>
}

const GuidePattern = /<g\b[^>]*\bid\s*=\s*["']guide["'][^>]*>([\s\S]*?)<\/g>/i
const IdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const AllowedPaint = new Set(["none", "white", "#fff", "#ffffff", "black", "#000", "#000000", "currentcolor"])
const Unsafe: ReadonlyArray<readonly [RegExp, string]> = [
  [/<script/i, "scripts are not allowed"],
  [/<foreignObject/i, "<foreignObject> is not allowed"],
  [/<image/i, "embedded images are not allowed, draw the picture with shapes"],
  [/<style/i, "<style> blocks are not allowed, put fill and stroke on the shapes"],
  [/\son[a-z]+\s*=/i, "event attributes such as onclick are not allowed"],
  [/(?:xlink:)?href\s*=\s*["'](?!#)/i, "links to other files are not allowed"],
  [/url\(\s*["']?(?!#)/i, "url() may only point at ids inside the file"]
]

const decodeMetadata = Schema.decodeUnknownOption(Metadata)
const isLevel = Schema.is(Schema.Literals(Levels))

const attribute = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(tag)?.[1]

const paints = (markup: string): ReadonlyArray<string> => [
  ...[...markup.matchAll(/\s(?:fill|stroke)\s*=\s*["']([^"']*)["']/gi)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]]
  ),
  ...[...markup.matchAll(/(?:fill|stroke)\s*:\s*([^;"']+)/gi)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]]
  )
]

const isAllowedPaint = (value: string): boolean => {
  const paint = value.trim().toLowerCase()
  return AllowedPaint.has(paint) || paint.startsWith("url(#")
}

const titleCase = (id: string): string =>
  id
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")

const drawing = (inner: string): string =>
  inner
    .replaceAll(/<!--[\s\S]*?-->/g, "")
    .replaceAll(/<title>[\s\S]*?<\/title>/gi, "")
    .replaceAll(/<desc>[\s\S]*?<\/desc>/gi, "")
    .replaceAll(/<metadata>[\s\S]*?<\/metadata>/gi, "")
    .replaceAll(/>\s+</g, "><")
    .replaceAll(/\s+/g, " ")
    .trim()

const readMetadata = (block: string, problem: (message: string) => void) => {
  try {
    const parsed: unknown = parseYaml(block)
    const decoded = decodeMetadata(parsed)
    if (decoded._tag === "Some") {
      return {
        ...decoded.value,
        translations: readTranslations(parsed, PictureTranslation, "name, tags and finish", problem)
      }
    }
    const fields: {
      readonly level?: unknown
      readonly tags?: unknown
      readonly author?: unknown
      readonly added?: unknown
    } = typeof parsed === "object" && parsed !== null ? parsed : {}
    if (fields.level !== undefined && !isLevel(fields.level)) {
      problem(`level must be one of ${Levels.join(", ")}`)
    }
    if (fields.tags !== undefined && !Array.isArray(fields.tags)) {
      problem("tags must be a list, for example: tags: [forest, autumn]")
    }
    if (fields.added !== undefined && !(typeof fields.added === "string" && AddedDay.test(fields.added))) {
      problem('added must be a date as YYYY-MM-DD in quotes, like added: "2026-12-09"')
    }
    return undefined
  } catch {
    problem("the <metadata> block is not valid YAML, check the indentation and colons")
    return undefined
  }
}

export interface PictureFileResult {
  readonly entry?: PictureEntry
  readonly problems: ReadonlyArray<Problem>
}

export const readPictureFile = (options: {
  readonly file: string
  readonly source: string
  readonly pack: string
}): PictureFileResult => {
  const { file, source, pack } = options
  const problems: Array<Problem> = []
  const problem = (message: string) => problems.push({ file, message })
  const id = file.replace(/^.*\//, "").replace(/\.svg$/, "")

  if (!IdPattern.test(id)) {
    problem(`the file name must be lowercase words joined by dashes, like happy-snail.svg`)
  }

  const wellFormed = XMLValidator.validate(source)
  if (wellFormed !== true) {
    problem(`the file is not valid SVG: ${wellFormed.err.msg} (line ${wellFormed.err.line})`)
    return { problems }
  }

  const root = /<svg\b[^>]*>/i.exec(source)?.[0]
  const inner = /<svg\b[^>]*>([\s\S]*)<\/svg>\s*$/i.exec(source.trim())?.[1]
  if (!root || inner === undefined) {
    problem("the file must be a single <svg> element")
    return { problems }
  }

  const viewBox = attribute(root, "viewBox")
    ?.trim()
    .replaceAll(/[\s,]+/g, " ")
  if (viewBox !== ViewBox) {
    problem(`the <svg> needs viewBox="${ViewBox}"`)
  }

  const name = /<title>([\s\S]*?)<\/title>/i.exec(inner)?.[1]?.trim()
  if (!name) {
    problem(`add a <title> with the picture's name, for example <title>${titleCase(id)}</title>`)
  }

  const block = /<metadata>([\s\S]*?)<\/metadata>/i.exec(inner)?.[1]
  const metadata = block === undefined ? { translations: {} } : readMetadata(block, problem)

  for (const [pattern, message] of Unsafe) {
    if (pattern.test(inner)) {
      problem(message)
    }
  }

  const colors = [...new Set(paints(inner).filter((value) => !isAllowedPaint(value)))]
  if (colors.length > 0) {
    problem(`use black lines with white or no fill, so children can color it in (found ${colors.join(", ")})`)
  }

  const shapes = drawing(inner)
  const guideBlock = GuidePattern.exec(shapes)
  const svg = guideBlock ? shapes.replace(guideBlock[0], "").trim() : shapes
  const guide = guideBlock ? guideBlock[0].replace(/\sid\s*=\s*["']guide["']/i, "") : null
  if (guideBlock && /<g\b/i.test(guideBlock[1] ?? "")) {
    problem('the <g id="guide"> group can\'t contain other groups')
  }
  if (svg.length === 0) {
    problem("the picture has no shapes")
  }

  if (problems.length > 0 || !name || !metadata) {
    return { problems }
  }
  return {
    problems,
    entry: {
      id,
      name,
      theme: pack,
      level: metadata.level ?? "simple",
      tags: metadata.tags ?? [],
      svg,
      guide,
      finish: metadata.finish ?? null,
      added: metadata.added ?? null,
      translations: metadata.translations
    }
  }
}
