import { createHash } from "node:crypto"
import { readFile, rm, writeFile } from "node:fs/promises"
import { Schema } from "effect"

const Manifest = Schema.fromJsonString(
  Schema.Record(
    Schema.String,
    Schema.Struct({
      file: Schema.String,
      css: Schema.optional(Schema.Array(Schema.String)),
      assets: Schema.optional(Schema.Array(Schema.String))
    })
  )
)

const dist = new URL("../dist/", import.meta.url)
const manifestFile = new URL(".vite/manifest.json", dist)
const workerFile = new URL("sw.js", dist)

const manifest = Schema.decodeUnknownSync(Manifest)(await readFile(manifestFile, "utf8"))
const assets = [
  ...new Set(Object.values(manifest).flatMap((entry) => [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]))
]
  .map((file) => `/${file}`)
  .sort()

const version = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0, 12)
const worker = await readFile(workerFile, "utf8")
const assetsPlaceholder = "const ASSETS = []"
const buildPlaceholder = 'const BUILD = "dev"'
for (const placeholder of [assetsPlaceholder, buildPlaceholder]) {
  if (!worker.includes(placeholder)) {
    throw new Error(`public/sw.js is missing ${placeholder}`)
  }
}

await writeFile(
  workerFile,
  worker
    .replace(assetsPlaceholder, `const ASSETS = ${JSON.stringify(assets)}`)
    .replace(buildPlaceholder, `const BUILD = "${version}"`)
)
await rm(new URL(".vite/", dist), { recursive: true, force: true })
console.log(`dist/sw.js  precaches ${assets.length} files, build ${version}`)
