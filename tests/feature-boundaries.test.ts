import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { test } from "bun:test"

const source = resolve(import.meta.dir, "../src")
const features = join(source, "features")
const roots = new Set(["app.ts", "game-pages.ts", "main.ts"])

const filesIn = (folder: string): ReadonlyArray<string> =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".ts"))
    .map((name) => join(folder, name))

const importsOf = (file: string): ReadonlyArray<string> =>
  [...readFileSync(file, "utf8").matchAll(/(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+)"/g)].flatMap((match) =>
    match[1] === undefined ? [] : [resolve(dirname(file), match[1])]
  )

const featureOf = (file: string): string | null => {
  const path = relative(features, file)
  return path.startsWith("..") ? null : (path.split("/")[0] ?? null)
}

test("no feature imports another feature", () => {
  const leaks = filesIn(features).flatMap((file) =>
    importsOf(file)
      .filter((target) => {
        const owner = featureOf(target)
        return owner !== null && owner !== featureOf(file)
      })
      .map((target) => `${relative(source, file)} -> ${relative(source, target)}`)
  )
  assert.deepEqual(leaks, [])
})

test("only the app root imports features", () => {
  const leaks = filesIn(source)
    .filter((file) => featureOf(file) === null && !roots.has(relative(source, file)))
    .flatMap((file) =>
      importsOf(file)
        .filter((target) => featureOf(target) !== null)
        .map((target) => `${relative(source, file)} -> ${relative(source, target)}`)
    )
  assert.deepEqual(leaks, [])
})
