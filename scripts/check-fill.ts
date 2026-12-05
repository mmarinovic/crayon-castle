import { readdirSync, readFileSync } from "node:fs"
import { checkFill, FillCheck } from "./lib/fill-check.ts"
import { readPictureFile } from "./lib/picture-file.ts"

const folder = new URL("../pictures/", import.meta.url)
const only = process.argv.slice(2)
const Labels = {
  "too-thin": "too thin to tap",
  unreachable: "can't be filled from inside",
  leaks: "fill spills into a neighbour"
} as const

let checked = 0
const failing: Array<string> = []
for (const pack of readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
  if (only.length > 0 && !only.includes(pack.name)) {
    continue
  }
  for (const file of readdirSync(new URL(`${pack.name}/`, folder)).filter(
    (name) => name.endsWith(".svg") && !name.startsWith("_")
  )) {
    const path = `pictures/${pack.name}/${file}`
    const { entry } = readPictureFile({
      file: path,
      source: readFileSync(new URL(`${pack.name}/${file}`, folder), "utf8"),
      pack: pack.name
    })
    if (!entry) {
      continue
    }
    checked++
    const problems = checkFill(entry.svg)
    if (problems.length === 0) {
      continue
    }
    const summary = Object.entries(Labels).flatMap(([kind, label]) => {
      const list = problems.filter((problem) => problem.kind === kind)
      const first = list[0]
      return first === undefined
        ? []
        : [
            `${list.length} ${label} (first at ${Math.round((first.x * 400) / FillCheck.size)}, ${Math.round((first.y * 400) / FillCheck.size)})`
          ]
    })
    failing.push(`  ${path}: ${summary.join("; ")}`)
  }
}

if (failing.length > 0) {
  console.error(
    `check-fill: ${failing.length} of ${checked} pictures have areas a child can't color:\n${failing.join("\n")}`
  )
  process.exit(1)
}
console.log(`check-fill: every area in ${checked} pictures can be colored`)
