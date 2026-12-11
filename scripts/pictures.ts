import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { Schema } from "effect"
import { parse as parseYaml } from "yaml"
import { toGuideDocument, toSvgDocument } from "../src/catalog/svg-document.ts"
import { AppConfig } from "../src/config.ts"
import { measureAreas } from "./lib/area-check.ts"
import { Pack, readPictureFile } from "./lib/picture-file.ts"
import { PackTranslation, readTranslations } from "./lib/translations.ts"
import type { PictureEntry, Problem } from "./lib/picture-file.ts"

const FingerArea = 20 * 20
const SpeckArea = 12
const TinyAllowed = 10
const TinyShareAllowed = 0.4

const folder = new URL("../pictures/", import.meta.url)
const target = new URL("../src/generated/catalog.ts", import.meta.url)
const artFolder = new URL("../public/art/", import.meta.url)
const ArtSize = 400
const PackId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const decodePack = Schema.decodeUnknownOption(Pack)

const fail = (problems: ReadonlyArray<Problem>): never => {
  console.error("Some pictures need a fix:\n")
  for (const { file, message } of problems) {
    console.error(`  ${file}: ${message}`)
  }
  console.error("\nSee pictures/README.md for the rules.")
  process.exit(1)
}

const problems: Array<Problem> = []
const packs: Array<{ id: string; pack: Pack; translations: Readonly<Record<string, PackTranslation>> }> = []
const entries: Array<PictureEntry> = []
const seen = new Map<string, string>()
const tooSmall: Array<{ path: string; areas: number; tiny: number }> = []

const folders = (await readdir(folder, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
  .map((entry) => entry.name)
  .sort()

for (const id of folders) {
  const packFile = `pictures/${id}/pack.yml`
  if (!PackId.test(id)) {
    problems.push({ file: `pictures/${id}`, message: "pack folders are lowercase words joined by dashes" })
  }
  const raw = await readFile(new URL(`${id}/pack.yml`, folder), "utf8").catch(() => undefined)
  if (raw === undefined) {
    problems.push({ file: packFile, message: "every pack folder needs a pack.yml with at least a name" })
    continue
  }
  let yaml: unknown
  try {
    yaml = parseYaml(raw)
  } catch (error) {
    problems.push({
      file: packFile,
      message: `pack.yml is not valid YAML: ${error instanceof Error ? error.message.split("\n")[0] : error}`
    })
    continue
  }
  const decoded = decodePack(yaml)
  if (decoded._tag === "None") {
    problems.push({ file: packFile, message: 'pack.yml needs a name; season needs from and to as MM-DD, like "12-01"' })
    continue
  }
  const files = (await readdir(new URL(`${id}/`, folder)))
    .filter((file) => file.endsWith(".svg") && !file.startsWith("_"))
    .sort()
  if (files.length === 0) {
    console.warn(`pictures/${id}: no pictures yet, so the pack is left out for now`)
    continue
  }
  const translations = readTranslations(yaml, PackTranslation, "name, description and words", (message) =>
    problems.push({ file: packFile, message })
  )
  packs.push({ id, pack: decoded.value, translations })
  for (const file of files) {
    const path = `pictures/${id}/${file}`
    const result = readPictureFile({
      file: path,
      source: await readFile(new URL(`${id}/${file}`, folder), "utf8"),
      pack: id
    })
    problems.push(...result.problems)
    if (!result.entry) {
      continue
    }
    const earlier = seen.get(result.entry.id)
    if (earlier) {
      problems.push({ file: path, message: `the name "${file}" is already used by ${earlier}, pick another` })
    }
    seen.set(result.entry.id, path)
    entries.push(result.entry)
    const examples = `${id}/examples/${result.entry.id}`
    if (existsSync(new URL(`${examples}.png`, folder)) && !existsSync(new URL(`${examples}.webp`, folder))) {
      problems.push({
        file: `pictures/${examples}.png`,
        message: "run bun run examples to build the sharp version of this example"
      })
    }
    if (result.entry.level === "simple") {
      const report = measureAreas(result.entry.svg, FingerArea, SpeckArea)
      if (report.tiny > TinyAllowed || report.tiny > report.areas * TinyShareAllowed) {
        tooSmall.push({ path, ...report })
      }
    }
  }
}
for (const { id, pack } of packs) {
  if (pack.cover && !entries.some((entry) => entry.id === pack.cover && entry.theme === id)) {
    problems.push({ file: `pictures/${id}/pack.yml`, message: `cover "${pack.cover}" is not a picture in this pack` })
  }
}
if (problems.length > 0) {
  fail(problems)
}

if (tooSmall.length > 0) {
  console.warn(
    `\n${tooSmall.length} simple pictures have areas too small for a finger (under 20 × 20). Make them bigger or merge them:`
  )
  for (const { path, areas, tiny } of tooSmall.sort((a, b) => b.tiny - a.tiny)) {
    console.warn(`  ${path}: ${tiny} of ${areas} areas are too small`)
  }
}

const ordered = packs.sort(
  (a, b) => (a.pack.order ?? 1000) - (b.pack.order ?? 1000) || a.pack.name.localeCompare(b.pack.name)
)
const packIds = ordered.map(({ id }) => id)
const packList = ordered.map(({ id, pack, translations }) => ({
  id,
  label: pack.name,
  description: pack.description ?? "",
  author: pack.author ?? "",
  words: pack.words ?? [],
  season: pack.season ?? null,
  cover: pack.cover ?? entries.find((entry) => entry.theme === id)?.id ?? "",
  translations
}))
const pictures = entries.sort(
  (a, b) =>
    packIds.indexOf(a.theme) - packIds.indexOf(b.theme) ||
    (b.added ?? "").localeCompare(a.added ?? "") ||
    a.id.localeCompare(b.id)
)

const versionOf = (svg: string) => createHash("sha256").update(svg).digest("hex").slice(0, 10)
const coverIds = new Set(packList.map((pack) => pack.cover))

await rm(artFolder, { recursive: true, force: true })
await mkdir(new URL(AppConfig.art.coversFolder, artFolder), { recursive: true })
await mkdir(new URL("examples/", artFolder), { recursive: true })
await mkdir(new URL("guides/", artFolder), { recursive: true })
const catalog = []
for (const { svg, guide: guideShapes, added: _added, ...entry } of pictures) {
  const version = versionOf(svg)
  const exampleFile = new URL(`${entry.theme}/examples/${entry.id}.png`, folder)
  const sharpFile = new URL(`${entry.theme}/examples/${entry.id}.webp`, folder)
  const example = existsSync(exampleFile)
    ? versionOf(Buffer.concat([await readFile(exampleFile), await readFile(sharpFile)]).toString("base64"))
    : null
  if (example !== null) {
    await copyFile(exampleFile, new URL(`examples/${entry.id}.png`, artFolder))
    await copyFile(sharpFile, new URL(`examples/${entry.id}.webp`, artFolder))
  }
  await writeFile(new URL(`${entry.id}.svg`, artFolder), toSvgDocument(svg, ArtSize))
  if (coverIds.has(entry.id)) {
    await writeFile(new URL(`${AppConfig.art.coversFolder}${entry.id}.svg`, artFolder), toSvgDocument(svg, ArtSize))
  }
  const guide = guideShapes === null ? null : versionOf(guideShapes)
  if (guideShapes !== null) {
    await writeFile(new URL(`guides/${entry.id}.svg`, artFolder), toGuideDocument(guideShapes, ArtSize))
  }
  catalog.push({ ...entry, version, example, guide })
}

await mkdir(new URL(".", target), { recursive: true })
await writeFile(
  target,
  [
    `import type { Picture } from "../domain/picture.ts"`,
    ``,
    `export const CategoryIds = ${JSON.stringify(packIds)} as const`,
    ``,
    `export const Categories = ${JSON.stringify(packList)} as const`,
    ``,
    `export const BuiltInPictures: ReadonlyArray<Omit<Picture, "art" | "id" | "exampleThumb"> & { readonly id: string }> = ${JSON.stringify(catalog)}`,
    ``
  ].join("\n")
)
console.log(`pictures: ${catalog.length} pictures in ${packIds.length} packs`)
