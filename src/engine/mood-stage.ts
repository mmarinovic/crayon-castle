import { MoodIds, SceneIds, StageLayers, StageLight } from "../constants/mood-stage.ts"
import type { MoodId, SceneId, StageColors, StageLayer } from "../constants/mood-stage.ts"
import { mixOklab, toOklab } from "./oklab.ts"
import { hexOfLab, lch } from "./sneaky-shades.ts"
import { clamp } from "./geometry.ts"
import { seededRandom } from "./random.ts"

type Depth = "far" | "mid" | "ground" | "glow" | "beam"

interface Tone {
  readonly from: StageLayer
  readonly toward?: "white" | "black" | StageLayer
  readonly amount?: number
}

interface PartDef {
  readonly key: string
  readonly depth: Depth
  readonly tone: Tone
  readonly d?: string
  readonly circle?: readonly [number, number, number]
  readonly outline?: boolean
}

const part = (key: string, depth: Depth, d: string, tone: Tone, outline = true): PartDef => ({
  key,
  depth,
  d,
  tone,
  outline
})

const dot = (key: string, depth: Depth, circle: readonly [number, number, number], tone: Tone, outline = true) => ({
  key,
  depth,
  circle,
  tone,
  outline
})

const sea: Tone = { from: "sky", toward: "far", amount: 0.45 }
const light: Tone = { from: "ground", toward: "white", amount: 0.62 }
const dark: Tone = { from: "ground", toward: "black", amount: 0.3 }
const mid: Tone = { from: "far", toward: "ground", amount: 0.5 }
const glow: Tone = { from: "glow" }

const Scenes: Readonly<Record<SceneId, ReadonlyArray<PartDef>>> = {
  harbor: [
    part("hills", "far", "M0 248 Q55 212 115 232 Q170 250 225 222 Q300 196 400 238 V400 H0Z", { from: "far" }),
    part("sea", "mid", "M0 262 Q50 254 100 262 T200 262 T300 262 T400 262 V400 H0Z", sea),
    part("hull", "mid", "M242 286 H322 L308 304 H258Z", dark),
    part("sail", "mid", "M284 282 V230 L316 282Z", { from: "glow", toward: "white", amount: 0.55 }),
    part("cliff", "ground", "M0 268 L62 260 Q118 258 148 286 Q178 316 236 330 Q312 346 400 336 V400 H0Z", {
      from: "ground"
    }),
    part("tower", "ground", "M64 262 L72 168 H96 L104 262Z", light),
    part("stripe", "ground", "M67.4 228 L68.8 208 H99.2 L100.6 228Z", { from: "ground" }),
    part("roof", "ground", "M64 150 L84 128 L104 150Z", dark),
    part("lamp", "glow", "M70 168 V150 H98 V168Z", glow),
    part("door", "glow", "M80 262 V244 Q84 238 88 244 V262Z", glow),
    part("beam", "beam", "M84 158 L400 104 L400 214Z", glow, false)
  ],
  mountain: [
    part("range", "far", "M0 258 L58 192 L98 226 L160 146 L214 212 L258 178 L318 234 L360 198 L400 228 V400 H0Z", {
      from: "far"
    }),
    part("snow", "far", "M160 146 L142 170 L156 164 L166 174 L178 162Z", { from: "far", toward: "white", amount: 0.8 }),
    part("hills", "mid", "M0 300 Q80 256 160 284 Q240 312 320 276 Q362 262 400 282 V400 H0Z", mid),
    part("tree-a", "mid", "M60 292 L74 254 L88 292Z", dark),
    part("tree-b", "mid", "M96 296 L108 266 L120 296Z", dark),
    part("tree-c", "mid", "M190 300 L204 262 L218 300Z", dark),
    part("peak", "ground", "M0 362 Q90 330 172 340 Q226 300 266 252 L334 252 Q370 300 400 314 V400 H0Z", {
      from: "ground"
    }),
    part("hall", "ground", "M272 252 V214 H328 V252Z", light),
    part("dome", "ground", "M270 214 A30 30 0 0 1 330 214Z", { from: "ground", toward: "white", amount: 0.8 }),
    part("slit", "glow", "M296 186 H304 L303 214 H297Z", glow),
    dot("window", "glow", [300, 232, 7], glow)
  ],
  rooftops: [
    part(
      "skyline",
      "far",
      "M0 250 H30 V200 H60 V228 H90 V168 H120 V214 H160 V184 H190 V238 H228 V158 H260 V208 H300 V188 H340 V224 H370 V178 H400 V400 H0Z",
      { from: "far" }
    ),
    part(
      "far-windows",
      "glow",
      "M98 182 h8 v8 h-8z M98 198 h8 v8 h-8z M236 172 h8 v8 h-8z M236 190 h8 v8 h-8z M376 192 h8 v8 h-8z M166 196 h8 v8 h-8z",
      { from: "glow", toward: "white", amount: 0.2 },
      false
    ),
    part("house-a", "mid", "M20 300 V262 L60 232 L100 262 V300Z", { from: "ground", toward: "white", amount: 0.45 }),
    part("house-b", "mid", "M150 300 V250 L195 214 L240 250 V300Z", { from: "far", toward: "white", amount: 0.4 }),
    part("house-c", "mid", "M290 300 V266 L330 238 L370 266 V300Z", { from: "ground", toward: "white", amount: 0.45 }),
    part("windows", "glow", "M48 268 h22 v18 h-22z M180 244 h30 v22 h-30z M318 272 h22 v18 h-22z", glow),
    part("roofs", "ground", "M0 336 L120 298 L238 332 L324 302 L400 322 V400 H0Z", { from: "ground" }),
    part("chimney-a", "ground", "M58 326 V292 H80 V318Z", dark),
    part("chimney-b", "ground", "M340 318 V290 H360 V318Z", dark),
    part("skylight", "glow", "M176 340 h40 v26 h-40z", glow)
  ],
  deepSea: [
    part(
      "walls",
      "far",
      "M0 0 H72 Q94 120 62 220 Q40 300 92 400 H0Z M400 0 H330 Q302 140 346 240 Q372 320 322 400 H400Z",
      {
        from: "far"
      }
    ),
    part("ridge", "mid", "M0 332 Q60 290 120 312 Q152 270 202 282 Q262 262 302 302 Q350 292 400 322 V400 H0Z", mid),
    part("floor", "ground", "M0 362 Q100 340 200 356 Q300 370 400 350 V400 H0Z", { from: "ground" }),
    part("kelp-a", "ground", "M118 362 Q108 322 124 290 Q138 260 128 228 L136 228 Q148 262 132 292 Q120 322 128 362Z", {
      from: "far",
      toward: "ground",
      amount: 0.25
    }),
    part("kelp-b", "ground", "M76 366 Q70 336 82 312 Q92 290 86 266 L93 266 Q101 292 89 314 Q79 336 85 366Z", {
      from: "far",
      toward: "ground",
      amount: 0.25
    }),
    part("bell", "ground", "M232 352 Q232 300 262 300 Q292 300 292 352Z", light),
    dot("porthole", "glow", [262, 326, 10], glow),
    dot("bubble-a", "glow", [272, 270, 6], { from: "glow", toward: "white", amount: 0.6 }),
    dot("bubble-b", "glow", [282, 244, 4], { from: "glow", toward: "white", amount: 0.6 }),
    dot("bubble-c", "glow", [268, 222, 3], { from: "glow", toward: "white", amount: 0.6 })
  ]
}

const StarPoints: ReadonlyArray<readonly [number, number, number]> = [
  [40, 40, 2.4],
  [92, 76, 1.8],
  [150, 30, 2.2],
  [212, 64, 1.6],
  [262, 26, 2.4],
  [330, 58, 2],
  [372, 112, 1.6],
  [118, 128, 1.6],
  [300, 140, 1.8]
]

export interface Lighting {
  readonly dusk: number
  readonly night: number
}

export const lightingAt = (time: number): Lighting => {
  const t = clamp(time, 0, 1)
  return { dusk: Math.max(0, 1 - Math.abs(t - 0.5) / 0.25), night: clamp((t - 0.5) / 0.4, 0, 1) }
}

export interface Disc {
  readonly x: number
  readonly y: number
  readonly visible: boolean
}

const arc = (angle: number): readonly [number, number] => [200 + 160 * Math.cos(angle), 236 - 176 * Math.sin(angle)]

export const sunAt = (time: number): Disc => {
  const t = clamp(time, 0, 1)
  const [x, y] = arc(Math.PI * 0.55 * (1 - t / 0.72))
  return { x, y, visible: t < 0.72 }
}

export const moonAt = (time: number): Disc => {
  const t = clamp(time, 0, 1)
  const [x, y] = arc(Math.PI * (1 - 0.42 * ((t - 0.45) / 0.55)))
  return { x, y, visible: t > 0.45 }
}

export interface StageLook {
  readonly scene: SceneId
  readonly colors: StageColors
  readonly time: number
  readonly depth: boolean
}

const depthColors = (colors: StageColors, mix: { readonly far: number }): StageColors => ({
  ...colors,
  far: mixOklab(colors.far, mixOklab(colors.sky, StageLight.white, 0.35), mix.far)
})

const toneColor = (tone: Tone, colors: StageColors): string => {
  const from = colors[tone.from]
  if (tone.toward === undefined) {
    return from
  }
  const toward =
    tone.toward === "white" ? StageLight.white : tone.toward === "black" ? StageLight.black : colors[tone.toward]
  return mixOklab(from, toward, tone.amount ?? 0.5)
}

interface StageShape {
  readonly key: string
  readonly d?: string
  readonly circle?: readonly [number, number, number]
  readonly fill: string
  readonly opacity: number
  readonly outline: boolean
}

export interface StageScene {
  readonly skyTop: string
  readonly skyBottom: string
  readonly shapes: ReadonlyArray<StageShape>
}

export const composeStage = (look: StageLook, depthMix: { readonly far: number; readonly mid: number }): StageScene => {
  const colors = look.depth ? depthColors(look.colors, depthMix) : look.colors
  const { dusk, night } = lightingAt(look.time)
  const sun = sunAt(look.time)
  const moon = moonAt(look.time)
  const parts = Scenes[look.scene]
  const layer = (depth: Depth): ReadonlyArray<StageShape> =>
    parts
      .filter((item) => item.depth === depth)
      .map((item) => {
        const base = toneColor(item.tone, colors)
        const fill = look.depth && depth === "mid" ? mixOklab(base, colors.sky, depthMix.mid) : base
        const common = {
          key: item.key,
          fill,
          opacity:
            depth === "beam" ? Math.min(0.55, night * 0.45 + dusk * 0.1) : depth === "glow" ? 0.6 + night * 0.4 : 1,
          outline: item.outline !== false
        }
        return item.circle === undefined ? { ...common, d: item.d ?? "" } : { ...common, circle: item.circle }
      })
  const stars: ReadonlyArray<StageShape> = StarPoints.map(([x, y, r], index) => ({
    key: `star-${index}`,
    circle: [x, y, r],
    fill: mixOklab(colors.glow, StageLight.white, 0.6),
    opacity: night,
    outline: false
  }))
  const suns: ReadonlyArray<StageShape> = sun.visible
    ? [
        {
          key: "sun",
          circle: [sun.x, sun.y, 30] as const,
          fill: mixOklab(StageLight.sun, StageLight.sunset, dusk),
          opacity: 1,
          outline: true
        }
      ]
    : []
  const moons: ReadonlyArray<StageShape> = moon.visible
    ? [{ key: "moon", circle: [moon.x, moon.y, 24] as const, fill: StageLight.moon, opacity: 1, outline: true }]
    : []
  const overlays: ReadonlyArray<StageShape> = [
    { key: "dusk", d: "M0 0 H400 V400 H0Z", fill: StageLight.dusk, opacity: dusk * 0.24, outline: false },
    { key: "night", d: "M0 0 H400 V400 H0Z", fill: StageLight.night, opacity: night * 0.52, outline: false }
  ]
  return {
    skyTop: mixOklab(colors.sky, StageLight.black, 0.12),
    skyBottom: mixOklab(colors.sky, StageLight.white, 0.3),
    shapes: [
      ...stars.filter((star) => star.opacity > 0),
      ...suns,
      ...layer("far"),
      ...layer("mid"),
      ...layer("ground"),
      ...overlays.filter((overlay) => overlay.opacity > 0),
      ...moons,
      ...layer("beam").filter((beam) => beam.opacity > 0),
      ...layer("glow")
    ]
  }
}

const round = (value: number): string => String(Math.round(value * 100) / 100)

export const stageSvg = (scene: StageScene, size: number, id = "sky"): string => {
  const shapes = scene.shapes
    .map((shape) => {
      const paint = `fill="${shape.fill}" fill-opacity="${round(shape.opacity)}"${
        shape.outline
          ? ` stroke="${StageLight.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
          : ""
      }`
      return shape.circle === undefined
        ? `<path d="${shape.d ?? ""}" ${paint}/>`
        : `<circle cx="${round(shape.circle[0])}" cy="${round(shape.circle[1])}" r="${round(shape.circle[2])}" ${paint}/>`
    })
    .join("")
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${size}" height="${size}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scene.skyTop}"/><stop offset="1" stop-color="${scene.skyBottom}"/></linearGradient></defs><rect width="400" height="400" fill="url(#${id})"/>${shapes}</svg>`
}

export type Harmony = "free" | "mono" | "analogous" | "complementary" | "triadic"
export const Harmonies: ReadonlyArray<Harmony> = ["free", "mono", "analogous", "complementary", "triadic"]

const Roles: Readonly<Record<StageLayer, { readonly l: number; readonly c: number }>> = {
  sky: { l: 0.82, c: 0.08 },
  far: { l: 0.62, c: 0.09 },
  ground: { l: 0.46, c: 0.11 },
  glow: { l: 0.9, c: 0.15 }
}

const hueTurns = (
  harmony: Harmony,
  spread: { readonly analogous: number; readonly triadic: number; readonly complementary: number }
): Readonly<Record<StageLayer, number>> =>
  harmony === "analogous"
    ? { sky: 0, far: spread.analogous, ground: -spread.analogous, glow: spread.analogous * 2 }
    : harmony === "complementary"
      ? { sky: 0, far: 0, ground: spread.complementary, glow: spread.complementary }
      : harmony === "triadic"
        ? { sky: 0, far: spread.triadic, ground: -spread.triadic, glow: 0 }
        : { sky: 0, far: 0, ground: 0, glow: 0 }

export const harmonize = (
  colors: StageColors,
  picked: StageLayer,
  color: string,
  harmony: Harmony,
  spread: { readonly analogous: number; readonly triadic: number; readonly complementary: number }
): StageColors => {
  if (harmony === "free") {
    return { ...colors, [picked]: color }
  }
  const lab = toOklab(color)
  const hue = (Math.atan2(lab.b, lab.a) * 180) / Math.PI
  const chroma = Math.hypot(lab.a, lab.b)
  const turns = hueTurns(harmony, spread)
  const tint = (layer: StageLayer): string => {
    if (layer === picked) {
      return color
    }
    const role = Roles[layer]
    const c = harmony === "mono" ? Math.min(chroma, role.c) : Math.max(0.05, Math.min(chroma, role.c + 0.04))
    return hexOfLab(lch(role.l, c, hue + turns[layer] - turns[picked]))
  }
  return { sky: tint("sky"), far: tint("far"), ground: tint("ground"), glow: tint("glow") }
}

export interface SceneFeel {
  readonly light: number
  readonly chroma: number
  readonly warmth: number
  readonly night: number
}

export const feelOf = (look: StageLook): SceneFeel => {
  const { night, dusk } = lightingAt(look.time)
  const weights: Readonly<Record<StageLayer, number>> = { sky: 0.45, far: 0.2, ground: 0.25, glow: 0.1 }
  let light = 0
  let chroma = 0
  let warmth = 0
  for (const layer of StageLayers) {
    const lab = toOklab(look.colors[layer])
    const c = Math.hypot(lab.a, lab.b)
    const hue = Math.atan2(lab.b, lab.a)
    light += lab.l * weights[layer]
    chroma += c * weights[layer]
    warmth += Math.cos(hue - (55 * Math.PI) / 180) * Math.min(1, c / 0.1) * weights[layer]
  }
  return {
    light: light * (1 - night * 0.5),
    chroma,
    warmth: clamp(warmth + dusk * 0.25, -1, 1),
    night
  }
}

const MoodTargets: Readonly<Record<MoodId, SceneFeel>> = {
  happy: { light: 0.8, chroma: 0.14, warmth: 0.7, night: 0 },
  sleepy: { light: 0.36, chroma: 0.07, warmth: -0.3, night: 1 },
  spooky: { light: 0.3, chroma: 0.11, warmth: -0.5, night: 0.85 },
  calm: { light: 0.74, chroma: 0.07, warmth: -0.6, night: 0.1 },
  party: { light: 0.55, chroma: 0.18, warmth: 0.35, night: 0.6 },
  stormy: { light: 0.42, chroma: 0.03, warmth: -0.3, night: 0.3 }
}

export const moodMatch = (feel: SceneFeel, mood: MoodId): number => {
  const target = MoodTargets[mood]
  const gap = Math.hypot(
    (feel.light - target.light) / 0.35,
    (feel.chroma - target.chroma) / 0.12,
    (feel.warmth - target.warmth) / 1.2,
    (feel.night - target.night) / 0.9
  )
  return clamp(1 - gap / 2, 0, 1)
}

export const moodStars = (match: number): number => (match >= 0.66 ? 3 : match >= 0.4 ? 2 : 1)

export type MusicScale = "major" | "pentatonic" | "minor" | "dorian" | "whole"
export type MusicVoice = "marimba" | "bells" | "musicBox" | "pad" | "cello"

export interface MusicParams {
  readonly tempo: number
  readonly scale: MusicScale
  readonly voice: MusicVoice
  readonly root: number
  readonly density: number
  readonly brightness: number
  readonly rain: number
}

export const ScaleSteps: Readonly<Record<MusicScale, ReadonlyArray<number>>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  pentatonic: [0, 2, 4, 7, 9],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  whole: [0, 2, 4, 6, 8, 10]
}

export const musicFor = (feel: SceneFeel): MusicParams => {
  const bright = feel.light >= 0.5
  const warm = feel.warmth >= 0
  const spooky = !bright && feel.warmth < -0.2 && feel.chroma >= 0.09
  const stormy = feel.chroma < 0.05 && feel.light < 0.6
  const scale: MusicScale = spooky ? "whole" : bright ? (warm ? "major" : "pentatonic") : warm ? "dorian" : "minor"
  const voice: MusicVoice = stormy
    ? "cello"
    : feel.night > 0.6
      ? "musicBox"
      : warm
        ? "marimba"
        : bright
          ? "bells"
          : "pad"
  return {
    tempo: Math.round(clamp(58 + feel.light * 46 + feel.chroma * 160 - feel.night * 16, 58, 132)),
    scale,
    voice,
    root: 55 + Math.round((feel.warmth + 1) * 2.5),
    density: clamp(0.25 + feel.chroma * 3.5, 0.25, 1),
    brightness: Math.round(500 + feel.light * 4200),
    rain: stormy ? Math.min(1, 0.4 + (0.05 - feel.chroma) * 10) : 0
  }
}

export const sameLook = (one: StageLook, two: StageLook): boolean =>
  one.scene === two.scene &&
  one.time === two.time &&
  one.depth === two.depth &&
  StageLayers.every((layer) => one.colors[layer] === two.colors[layer])

export interface StageAbilities {
  readonly layers: ReadonlyArray<StageLayer | "world">
  readonly palette: "starter" | "full"
  readonly harmony: boolean
  readonly depth: boolean
  readonly script: boolean
}

export const abilitiesAt = (level: number): StageAbilities => ({
  layers: level <= 1 ? ["sky", "world"] : ["sky", "far", "ground", "glow"],
  palette: level <= 2 ? "starter" : "full",
  harmony: level >= 4,
  depth: level >= 4,
  script: level >= 5
})

export const paintWorld = (colors: StageColors, color: string): StageColors => ({
  ...colors,
  ground: color,
  far: mixOklab(color, colors.sky, 0.42)
})

export const layerOfPart = (scene: SceneId, key: string): StageLayer | null => {
  if (key === "sky") {
    return "sky"
  }
  const found = Scenes[scene].find((item) => item.key === key)
  return found === undefined ? null : found.depth === "glow" || found.depth === "beam" ? "glow" : found.tone.from
}

export const tappable = (key: string): boolean =>
  !(key === "sun" || key === "moon" || key === "dusk" || key === "night" || key === "beam" || key.startsWith("star"))

export type StagePick = StageLayer | "world"

export type HarmonySpread = { readonly analogous: number; readonly triadic: number; readonly complementary: number }

export const moodOf = (seed: number): MoodId => MoodIds[Math.floor(seededRandom(seed)() * MoodIds.length)] ?? "happy"

export const moodAfter = (mood: MoodId, seed: number): MoodId => {
  const others = MoodIds.filter((candidate) => candidate !== mood)
  return others[Math.floor(seededRandom(seed)() * others.length)] ?? "happy"
}

export const nextScene = (scene: SceneId): SceneId =>
  SceneIds[(SceneIds.indexOf(scene) + 1) % SceneIds.length] ?? "harbor"

export const pickColor = (colors: StageColors, pick: StagePick): string =>
  pick === "world" ? colors.ground : colors[pick]

export const paintPick = (
  colors: StageColors,
  pick: StagePick,
  color: string,
  harmony: Harmony,
  level: number,
  spread: HarmonySpread
): StageColors =>
  pick === "world"
    ? paintWorld(colors, color)
    : harmonize(colors, pick, color, abilitiesAt(level).harmony ? harmony : "free", spread)

export const fitPick = (pick: StagePick, level: number): StagePick => {
  const layers = abilitiesAt(level).layers
  return layers.includes(pick)
    ? pick
    : pick === "world"
      ? "ground"
      : layers.includes("world")
        ? pick === "sky"
          ? "sky"
          : "world"
        : "sky"
}

export const pickForPart = (part: StageLayer, level: number): StagePick | null => {
  const layers = abilitiesAt(level).layers
  const pick: StagePick = layers.includes(part)
    ? part
    : part === "sky"
      ? "sky"
      : layers.includes("world")
        ? "world"
        : "sky"
  return pick === "world" && part === "glow" ? null : pick
}

export const snapScript = <A>(script: ReadonlyArray<A>, look: A, panels: number): ReadonlyArray<A> =>
  script.length >= panels ? [...script.slice(1), look] : [...script, look]
