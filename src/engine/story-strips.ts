import type { Outcome } from "./staircase.ts"
import { shuffle } from "./random.ts"
import type { Random } from "./random.ts"

const StoryKinds = ["everyday", "cause", "feelings"] as const
export type StoryKind = (typeof StoryKinds)[number]

const MissingPlaces = ["next", "middle"] as const
export type MissingPlace = (typeof MissingPlaces)[number]

export interface StoryLevel {
  readonly panels: number
  readonly missing: MissingPlace
  readonly kinds: ReadonlyArray<StoryKind>
}

export interface StoryInfo {
  readonly id: string
  readonly kind: StoryKind
  readonly panels: number
}

export type SceneShape =
  | {
      readonly kind: "circle"
      readonly cx: number
      readonly cy: number
      readonly r: number
      readonly fill: string
      readonly line?: number
    }
  | {
      readonly kind: "ellipse"
      readonly cx: number
      readonly cy: number
      readonly rx: number
      readonly ry: number
      readonly fill: string
      readonly line?: number
    }
  | {
      readonly kind: "rect"
      readonly x: number
      readonly y: number
      readonly w: number
      readonly h: number
      readonly r?: number
      readonly fill: string
      readonly line?: number
    }
  | { readonly kind: "path"; readonly d: string; readonly fill: string; readonly line?: number }

const DefaultLine = 1.6

const round = (value: number): string => String(Math.round(value * 100) / 100)

type StrokeAttributes =
  | {
      readonly stroke: string
      readonly "stroke-width": string
      readonly "stroke-linecap": string
      readonly "stroke-linejoin": string
    }
  | { readonly stroke: string }

export type ShapeAttributes = StrokeAttributes &
  (
    | { readonly cx: string; readonly cy: string; readonly r: string; readonly fill: string }
    | { readonly cx: string; readonly cy: string; readonly rx: string; readonly ry: string; readonly fill: string }
    | {
        readonly x: string
        readonly y: string
        readonly width: string
        readonly height: string
        readonly rx: string
        readonly fill: string
      }
    | { readonly d: string; readonly fill: string }
  )

export const shapeAttrs = (shape: SceneShape, ink: string): ShapeAttributes => {
  const line = shape.line ?? DefaultLine
  const stroke: StrokeAttributes =
    line > 0
      ? { stroke: ink, "stroke-width": round(line), "stroke-linecap": "round", "stroke-linejoin": "round" }
      : { stroke: "none" }
  switch (shape.kind) {
    case "circle":
      return { cx: round(shape.cx), cy: round(shape.cy), r: round(shape.r), fill: shape.fill, ...stroke }
    case "ellipse":
      return {
        cx: round(shape.cx),
        cy: round(shape.cy),
        rx: round(shape.rx),
        ry: round(shape.ry),
        fill: shape.fill,
        ...stroke
      }
    case "rect":
      return {
        x: round(shape.x),
        y: round(shape.y),
        width: round(shape.w),
        height: round(shape.h),
        rx: round(shape.r ?? 0),
        fill: shape.fill,
        ...stroke
      }
    case "path":
      return { d: shape.d, fill: shape.fill, ...stroke }
  }
}

const escapeAttr = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")

export const sceneMarkup = (shapes: ReadonlyArray<SceneShape>, ink: string, size: number): string =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">`,
    ...shapes.map((shape) => {
      const attrs = Object.entries(shapeAttrs(shape, ink))
        .map(([key, value]) => `${key}="${escapeAttr(value)}"`)
        .join(" ")
      return `<${shape.kind} ${attrs}/>`
    }),
    "</svg>"
  ].join("")

export const slotCount = (panels: number, missing: MissingPlace): number => (missing === "next" ? panels + 1 : panels)

export const blankSlot = (panels: number, missing: MissingPlace): number =>
  missing === "next" ? panels : Math.floor(panels / 2)

export const missingFor = (level: StoryLevel, panels: number): MissingPlace =>
  level.panels === panels ? level.missing : "next"

export interface StripShape {
  readonly missing: MissingPlace
  readonly blank: number
  readonly slots: number
}

export const stripShape = (level: StoryLevel, panels: number): StripShape => {
  const missing = missingFor(level, panels)
  return { missing, blank: blankSlot(panels, missing), slots: slotCount(panels, missing) }
}

const inOrder = (items: ReadonlyArray<number>): boolean => items.every((item, index) => (items[index - 1] ?? -1) < item)

export const trayFor = (panels: number, missing: MissingPlace, random: Random): ReadonlyArray<number> => {
  const blank = blankSlot(panels, missing)
  const cards = Array.from({ length: panels }, (_, index) => index).filter((index) => index !== blank)
  if (cards.length < 2) {
    return cards
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const dealt = shuffle(cards, random)
    if (!inOrder(dealt)) {
      return dealt
    }
  }
  return [...cards].reverse()
}

export const emptySlots = (panels: number, missing: MissingPlace): ReadonlyArray<number | null> =>
  Array.from({ length: slotCount(panels, missing) }, () => null)

const fits = (panel: number, slot: number): boolean => panel === slot

export const placePanel = (
  placed: ReadonlyArray<number | null>,
  panel: number,
  slot: number
): ReadonlyArray<number | null> | null =>
  fits(panel, slot) && placed[slot] === null ? placed.map((current, index) => (index === slot ? panel : current)) : null

const openSlots = (placed: ReadonlyArray<number | null>, blank: number): ReadonlyArray<number> =>
  placed.flatMap((panel, index) => (panel === null && index !== blank ? [index] : []))

export const nextOpenSlot = (placed: ReadonlyArray<number | null>, blank: number): number | null =>
  openSlots(placed, blank)[0] ?? null

export const isOrdered = (placed: ReadonlyArray<number | null>, blank: number): boolean =>
  openSlots(placed, blank).length === 0

export const helpSlot = (placed: ReadonlyArray<number | null>, blank: number, help: boolean): number | null =>
  help ? nextOpenSlot(placed, blank) : null

export interface OrderState {
  readonly placed: ReadonlyArray<number | null>
  readonly tray: ReadonlyArray<number>
  readonly misses: number
  readonly hinted: boolean
}

export type PlaceResult =
  | { readonly _tag: "Missed"; readonly misses: number; readonly hinted: boolean }
  | {
      readonly _tag: "Placed"
      readonly placed: ReadonlyArray<number | null>
      readonly tray: ReadonlyArray<number>
      readonly done: boolean
      readonly hinted: boolean
    }

export const placeCard = (
  state: OrderState,
  panel: number,
  slot: number,
  blank: number,
  hintAfterMisses: number
): PlaceResult => {
  const placed = placePanel(state.placed, panel, slot)
  if (placed === null) {
    const misses = state.misses + 1
    return { _tag: "Missed", misses, hinted: state.hinted || misses >= hintAfterMisses }
  }
  const done = isOrdered(placed, blank)
  return {
    _tag: "Placed",
    placed,
    tray: state.tray.filter((item) => item !== panel),
    done,
    hinted: done ? false : state.hinted && state.misses >= hintAfterMisses
  }
}

export interface RoundRules {
  readonly cleanMisses: number
  readonly struggleMisses: number
}

export const roundResult = (misses: number, hints: number, rules: RoundRules): Outcome =>
  misses >= rules.struggleMisses ? "struggled" : misses <= rules.cleanMisses && hints === 0 ? "clean" : "okay"

export const storiesFor = (stories: ReadonlyArray<StoryInfo>, level: StoryLevel): ReadonlyArray<StoryInfo> => {
  const exact = stories.filter((story) => story.panels === level.panels && level.kinds.includes(story.kind))
  if (exact.length > 0) {
    return exact
  }
  const sized = stories.filter((story) => story.panels === level.panels)
  return sized.length > 0 ? sized : stories
}

export const pickStory = (
  stories: ReadonlyArray<StoryInfo>,
  level: StoryLevel,
  seen: ReadonlyArray<string>,
  random: Random
): string => {
  const pool = storiesFor(stories, level)
  const fresh = pool.filter((story) => !seen.includes(story.id))
  const choices = fresh.length > 0 ? fresh : pool.filter((story) => story.id !== seen.at(-1))
  const list = choices.length > 0 ? choices : pool
  return list.at(Math.floor(random() * list.length))?.id ?? stories[0]?.id ?? ""
}

export const levelForStory = (levels: ReadonlyArray<StoryLevel>, story: StoryInfo, current: number): number => {
  const here = levels[current - 1]
  if (here !== undefined && here.panels === story.panels) {
    return current
  }
  const index = levels.findIndex((level) => level.panels === story.panels && level.kinds.includes(story.kind))
  const sized = levels.findIndex((level) => level.panels === story.panels)
  return (index >= 0 ? index : sized >= 0 ? sized : current - 1) + 1
}

export interface StripGrid {
  readonly cols: number
  readonly rows: number
}

export const stripGrid = (count: number): StripGrid => {
  const cols = count <= 3 ? count : count === 4 ? 2 : 3
  return { cols: Math.max(1, cols), rows: Math.max(1, Math.ceil(count / Math.max(1, cols))) }
}
