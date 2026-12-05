import { existsSync } from "node:fs"
import { readdir, readFile, stat } from "node:fs/promises"
import { Resvg } from "@resvg/resvg-js"
import { toSvgDocument } from "../src/catalog/svg-document.ts"
import { findAreas, nearestArea } from "../src/engine/color-by-number.ts"
import { buildLineLayer } from "../src/engine/line-layer.ts"
import { readPictureFile } from "./lib/picture-file.ts"

const Size = 2048
const Source = 400
const InkLevels = 4
const Margin = 1.5
const Snap = 48
const MinShare = 0.005
const MinPixels = 6
const Distinct = 36
const MaxColors = 16
const WarnBelow = 0.98

const folder = new URL("../pictures/", import.meta.url)

type Color = readonly [number, number, number]

const distance = (a: Color, r: number, g: number, b: number): number => Math.hypot(a[0] - r, a[1] - g, a[2] - b)

const decode = (png: Buffer): Uint8Array => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Source}" height="${Source}">` +
    `<image href="data:image/png;base64,${png.toString("base64")}" width="${Source}" height="${Source}" image-rendering="optimizeSpeed"/></svg>`
  return new Resvg(svg, { background: "#fff" }).render().pixels
}

interface Sharpened {
  readonly rgb: Uint8Array<ArrayBuffer>
  readonly coverage: number
}

const sharpen = (svg: string, example: Uint8Array, size: number): Sharpened => {
  const lines = new Resvg(svg, { fitTo: { mode: "width", value: size }, background: "#fff" }).render().pixels
  const { layer } = buildLineLayer(new Uint8ClampedArray(lines), size, { r: 0, g: 0, b: 0 })
  const layout = findAreas(layer.wall, size)
  const { labels, depth } = layout
  const scale = size / Source
  const centre = (sx: number, sy: number): number =>
    Math.min(size - 1, Math.floor((sy + 0.5) * scale)) * size + Math.min(size - 1, Math.floor((sx + 0.5) * scale))
  const sourceArea = new Int32Array(Source * Source)
  const histograms = Array.from({ length: layout.count }, () => new Map<number, [number, number, number, number]>())
  const totals = new Array<number>(layout.count).fill(0)
  const deepest = Margin * scale * 3
  for (let sy = 0; sy < Source; sy++) {
    for (let sx = 0; sx < Source; sx++) {
      const p = sy * Source + sx
      const h = centre(sx, sy)
      const id = labels[h] ?? -1
      sourceArea[p] = id
      if (id < 0 || (depth[h] ?? 0) < deepest) {
        continue
      }
      const r = example[p * 4] ?? 0
      const g = example[p * 4 + 1] ?? 0
      const b = example[p * 4 + 2] ?? 0
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
      const histogram = histograms[id]
      const bucket = histogram?.get(key)
      if (bucket) {
        bucket[0] += r
        bucket[1] += g
        bucket[2] += b
        bucket[3] += 1
      } else {
        histogram?.set(key, [r, g, b, 1])
      }
      totals[id] = (totals[id] ?? 0) + 1
    }
  }
  const palettes: Array<Array<Color>> = histograms.map((histogram, id) => {
    const buckets = [...histogram.values()].sort((a, b) => b[3] - a[3])
    const palette: Array<Color> = []
    for (const bucket of buckets) {
      if (palette.length >= MaxColors) {
        break
      }
      if (palette.length > 0 && (bucket[3] < MinPixels || bucket[3] < (totals[id] ?? 0) * MinShare)) {
        break
      }
      const color: Color = [bucket[0] / bucket[3], bucket[1] / bucket[3], bucket[2] / bucket[3]]
      if (palette.every((known) => distance(known, ...color) > Distinct)) {
        palette.push(color)
      }
    }
    if (palette.length === 0) {
      const point = layout.points[id] ?? { x: 0, y: 0 }
      const sx = Math.min(Source - 1, Math.floor(point.x / scale))
      const sy = Math.min(Source - 1, Math.floor(point.y / scale))
      const p = sy * Source + sx
      palette.push([example[p * 4] ?? 255, example[p * 4 + 1] ?? 255, example[p * 4 + 2] ?? 255])
    }
    return palette
  })
  let covered = 0
  let sampled = 0
  const choice = new Int8Array(Source * Source)
  for (let p = 0; p < choice.length; p++) {
    const id = sourceArea[p] ?? -1
    const palette = palettes[id]
    if (palette === undefined) {
      continue
    }
    const r = example[p * 4] ?? 0
    const g = example[p * 4 + 1] ?? 0
    const b = example[p * 4 + 2] ?? 0
    let best = 0
    let bestDistance = Infinity
    palette.forEach((color, k) => {
      const d = distance(color, r, g, b)
      if (d < bestDistance) {
        best = k
        bestDistance = d
      }
    })
    choice[p] = bestDistance < Snap ? best : 0
    const h = centre(p % Source, Math.floor(p / Source))
    if ((depth[h] ?? 0) >= deepest) {
      sampled++
      if (bestDistance < Snap) {
        covered++
      }
    }
  }
  const nearest = nearestArea(labels, size, () => true)
  const rgb = new Uint8Array(size * size * 3)
  const votes = new Float64Array(MaxColors)
  const gain = scale / 2
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / scale - 0.5
    const y0 = Math.max(0, Math.min(Source - 1, Math.floor(v)))
    const y1 = Math.min(Source - 1, y0 + 1)
    const fy = Math.max(0, Math.min(1, v - y0))
    for (let x = 0; x < size; x++) {
      const h = y * size + x
      const own = labels[h] ?? -1
      const id = own >= 0 ? own : (nearest[h] ?? -1)
      const palette = palettes[id] ?? [[255, 255, 255]]
      let color: Color = palette[0] ?? [255, 255, 255]
      if (own >= 0 && palette.length > 1) {
        const u = (x + 0.5) / scale - 0.5
        const x0 = Math.max(0, Math.min(Source - 1, Math.floor(u)))
        const x1 = Math.min(Source - 1, x0 + 1)
        const fx = Math.max(0, Math.min(1, u - x0))
        votes.fill(0)
        let total = 0
        const vote = (p: number, weight: number) => {
          if (weight > 0 && sourceArea[p] === own) {
            votes[choice[p] ?? 0] = (votes[choice[p] ?? 0] ?? 0) + weight
            total += weight
          }
        }
        vote(y0 * Source + x0, (1 - fx) * (1 - fy))
        vote(y0 * Source + x1, fx * (1 - fy))
        vote(y1 * Source + x0, (1 - fx) * fy)
        vote(y1 * Source + x1, fx * fy)
        if (total > 0) {
          let first = 0
          let second = -1
          for (let k = 1; k < palette.length; k++) {
            if ((votes[k] ?? 0) > (votes[first] ?? 0)) {
              second = first
              first = k
            } else if (second < 0 || (votes[k] ?? 0) > (votes[second] ?? 0)) {
              second = k
            }
          }
          const a = palette[first] ?? color
          const b = palette[second < 0 ? first : second] ?? a
          const t = Math.max(0, Math.min(1, 0.5 + (((votes[first] ?? 0) - (votes[second] ?? 0)) / total) * gain))
          color = [a[0] * t + b[0] * (1 - t), a[1] * t + b[1] * (1 - t), a[2] * t + b[2] * (1 - t)]
        }
      }
      const raw = ((lines[h * 4] ?? 255) + (lines[h * 4 + 1] ?? 255) + (lines[h * 4 + 2] ?? 255)) / 765
      const ink = Math.round(raw * InkLevels) / InkLevels
      rgb[h * 3] = Math.round(color[0] * ink)
      rgb[h * 3 + 1] = Math.round(color[1] * ink)
      rgb[h * 3 + 2] = Math.round(color[2] * ink)
    }
  }
  return { rgb, coverage: sampled === 0 ? 1 : covered / sampled }
}

const toWebp = async (rgb: Uint8Array<ArrayBuffer>, size: number, target: string): Promise<void> => {
  const header = new TextEncoder().encode(`P6\n${size} ${size}\n255\n`)
  const encoder = Bun.spawn(["cwebp", "-quiet", "-lossless", "-o", target, "--", "-"], {
    stdin: new Blob([header, rgb])
  })
  if ((await encoder.exited) !== 0) {
    throw new Error(`cwebp could not write ${target}`)
  }
}

if (!Bun.which("cwebp")) {
  console.error("bun run examples needs cwebp from libwebp, for example: brew install webp")
  process.exit(1)
}

const changedAfter = async (target: URL, sources: ReadonlyArray<URL>): Promise<boolean> => {
  if (!existsSync(target)) {
    return true
  }
  const built = (await stat(target)).mtimeMs
  const times = await Promise.all(sources.map(async (source) => (await stat(source)).mtimeMs))
  return times.some((time) => time > built)
}

const args = process.argv.slice(2)
const force = args.includes("--force")
const only = args.filter((arg) => !arg.startsWith("--"))
const unsure: Array<string> = []
let built = 0
for (const pack of (await readdir(folder, { withFileTypes: true })).filter((entry) => entry.isDirectory())) {
  const examples = await readdir(new URL(`${pack.name}/examples/`, folder)).catch(() => [])
  for (const file of examples.filter((name) => name.endsWith(".png"))) {
    const id = file.slice(0, -4)
    if (only.length > 0 && !only.includes(id)) {
      continue
    }
    const svgFile = new URL(`${pack.name}/${id}.svg`, folder)
    const pngFile = new URL(`${pack.name}/examples/${file}`, folder)
    const target = new URL(`${pack.name}/examples/${id}.webp`, folder)
    if (!existsSync(svgFile)) {
      console.warn(`pictures/${pack.name}/examples/${file}: there is no ${id}.svg in the pack`)
      continue
    }
    if (!force && !(await changedAfter(target, [svgFile, pngFile]))) {
      continue
    }
    const entry = readPictureFile({
      file: `pictures/${pack.name}/${id}.svg`,
      source: await readFile(svgFile, "utf8"),
      pack: pack.name
    }).entry
    if (entry === undefined) {
      console.warn(`pictures/${pack.name}/${id}.svg: fix the picture first, bun run pictures says how`)
      continue
    }
    const { rgb, coverage } = sharpen(toSvgDocument(entry.svg, Source), decode(await readFile(pngFile)), Size)
    await toWebp(rgb, Size, Bun.fileURLToPath(target))
    built++
    if (coverage < WarnBelow) {
      unsure.push(`  pictures/${pack.name}/examples/${id}.webp: ${(coverage * 100).toFixed(1)}% of the colors matched`)
    }
  }
}
console.log(`examples: built ${built} sharp examples at ${Size} × ${Size}`)
if (unsure.length > 0) {
  console.warn("Compare these with their PNG, some shading may be lost:")
  console.warn(unsure.join("\n"))
}
