import { readFile, rm, writeFile } from "node:fs/promises"

const folder = new URL("../dist/.artifact/", import.meta.url)
const source = new URL("index.html", folder)
const target = new URL("../dist/artifact.html", import.meta.url)

const html = await readFile(source, "utf8")
const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? ""
const body = /<body>([\s\S]*?)<\/body>/.exec(html)?.[1] ?? ""

const keep = (pattern: RegExp) => head.match(pattern) ?? []
const page = [
  ...keep(/<title>[\s\S]*?<\/title>/g),
  ...keep(/<meta name="claude:[^>]*>/g),
  ...keep(/<link rel="(?:preconnect|stylesheet)"[^>]*>/g),
  ...keep(/<style[\s\S]*?<\/style>/g),
  ...keep(/<script[\s\S]*?<\/script>/g),
  body.trim()
].join("\n")

if (/<script[^>]*\ssrc=|<link rel="(?:modulepreload|stylesheet)" [^>]*href="\/assets\//.test(page)) {
  throw new Error("dist/artifact.html links to a separate file, so it isn't self-contained")
}

await writeFile(target, page)
await rm(folder, { recursive: true, force: true })
console.log(`dist/artifact.html  ${(page.length / 1024).toFixed(1)} KB`)
