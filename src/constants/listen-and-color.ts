import { BrandSun, Ink } from "./brand.ts"

export const ScenePartIds = ["roof", "wall", "door", "window", "sun", "tree", "flower", "cloud"] as const
export type ScenePart = (typeof ScenePartIds)[number]

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`

const petals = (x: number, y: number): string =>
  Array.from({ length: 5 }, (_, index) => {
    const angle = (index * 2 * Math.PI) / 5 - Math.PI / 2
    return circle(Number((x + 11 * Math.cos(angle)).toFixed(1)), Number((y + 11 * Math.sin(angle)).toFixed(1)), 8)
  }).join(" ")

export const ScenePaths: Readonly<Record<ScenePart, string>> = {
  roof: "M36 112L120 48l84 64z",
  wall: "M54 112h132v92H54z",
  door: "M104 148h32v56h-32z",
  window: "M66 126h32v28H66z",
  sun: circle(254, 44, 22),
  tree: "M248 82c18 0 30 12 30 28 0 16-12 28-30 28s-30-12-30-28c0-16 12-28 30-28z",
  flower: petals(214, 182),
  cloud: "M46 58c-12 0-16-16-4-20 0-12 16-18 24-10 6-12 28-10 30 4 12-2 18 14 8 20-2 4-6 6-12 6z"
}

export const SceneTrims = {
  ground: "#7CC97A",
  trunk: "#8D6E63",
  stem: "#43A047",
  center: BrandSun,
  sky: "#EAF6FF",
  knob: Ink
} as const
