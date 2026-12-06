import { AppConfig } from "../config.ts"
import type { BowColor, KiteColor, KitePattern, KiteShape } from "../constants/kite-maker.ts"
import type { Point } from "./geometry.ts"

const Config = AppConfig.kiteMaker

export interface PanelPaint {
  readonly color: KiteColor
  readonly pattern: KitePattern
}

export interface KiteFlight {
  readonly x: number
  readonly y: number
  readonly tilt: number
}

const Outlines: Readonly<Record<KiteShape, ReadonlyArray<Point>>> = {
  diamond: [
    { x: 100, y: 8 },
    { x: 172, y: 78 },
    { x: 100, y: 192 },
    { x: 28, y: 78 }
  ],
  delta: [
    { x: 100, y: 14 },
    { x: 186, y: 170 },
    { x: 100, y: 150 },
    { x: 14, y: 170 }
  ],
  hexagon: [
    { x: 100, y: 10 },
    { x: 176, y: 52 },
    { x: 176, y: 136 },
    { x: 100, y: 178 },
    { x: 24, y: 136 },
    { x: 24, y: 52 }
  ]
}

const Hubs: Readonly<Record<KiteShape, Point>> = {
  diamond: { x: 100, y: 78 },
  delta: { x: 100, y: 112 },
  hexagon: { x: 100, y: 94 }
}

export const kiteOutline = (shape: KiteShape): ReadonlyArray<Point> => Outlines[shape]

export const kiteHub = (shape: KiteShape): Point => Hubs[shape]

export const kitePanels = (shape: KiteShape): ReadonlyArray<ReadonlyArray<Point>> => {
  const outline = Outlines[shape]
  const hub = kiteHub(shape)
  if (shape === "delta") {
    const [top, right, notch, left] = outline
    return top === undefined || right === undefined || notch === undefined || left === undefined
      ? []
      : [
          [top, hub, left],
          [top, right, hub],
          [hub, right, notch, left]
        ]
  }
  return outline.map((point, index) => [hub, point, outline[(index + 1) % outline.length] ?? point])
}

export const panelCount = (shape: KiteShape): number => kitePanels(shape).length

const Tails: Readonly<Record<KiteShape, Point>> = {
  diamond: { x: 100, y: 192 },
  delta: { x: 100, y: 150 },
  hexagon: { x: 100, y: 178 }
}

export const kiteTail = (shape: KiteShape): Point => Tails[shape]

export const blankPanels = (shape: KiteShape): ReadonlyArray<PanelPaint | null> =>
  Array.from({ length: panelCount(shape) }, () => null)

export const paintPanel = (
  panels: ReadonlyArray<PanelPaint | null>,
  index: number,
  paint: PanelPaint
): ReadonlyArray<PanelPaint | null> => panels.map((panel, at) => (at === index ? paint : panel))

export const allPainted = (panels: ReadonlyArray<PanelPaint | null>): boolean =>
  panels.length > 0 && panels.every((panel) => panel !== null)

export const paintedCount = (panels: ReadonlyArray<PanelPaint | null>): number =>
  panels.filter((panel) => panel !== null).length

export const addBow = (bows: ReadonlyArray<BowColor>, bow: BowColor): ReadonlyArray<BowColor> =>
  bows.length >= Config.maxBows ? bows : [...bows, bow]

export const removeBow = (bows: ReadonlyArray<BowColor>): ReadonlyArray<BowColor> => bows.slice(0, -1)

export const canFly = (panels: ReadonlyArray<PanelPaint | null>, bows: ReadonlyArray<BowColor>): boolean =>
  allPainted(panels) && bows.length > 0

export const flightAt = (gust: number): KiteFlight => {
  if (gust <= 0) {
    return { x: 50, y: 78, tilt: 0 }
  }
  const climb = Math.min(1, gust / 3)
  const sway = Math.sin(gust * 1.7)
  return {
    x: Number((50 + sway * 16).toFixed(2)),
    y: Number((70 - climb * 46 + Math.cos(gust * 2.3) * 4).toFixed(2)),
    tilt: Number((sway * 14).toFixed(2))
  }
}

export const tailWave = (bows: number, gust: number): ReadonlyArray<Point> =>
  Array.from({ length: bows + 2 }, (_, index) => ({
    x: Number((Math.sin(gust * 1.3 + index * 1.1) * (6 + index * 3)).toFixed(2)),
    y: index * 26
  }))

export const flightDone = (gust: number): boolean => gust >= Config.gusts
