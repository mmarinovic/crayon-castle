import { readFile, writeFile } from "node:fs/promises"

const source = new URL("../dist/index.html", import.meta.url)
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

await writeFile(target, page)
console.log(`dist/artifact.html  ${(page.length / 1024).toFixed(1)} KB`)
