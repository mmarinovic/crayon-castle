import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { CritterColors, HideBackdropIds, HideCoverIds, HideScene, TallHideScene } from "../constants/hide-and-seek.ts"
import type { HideBackdrop, HideCover, HideSceneShape } from "../constants/hide-and-seek.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.hideAndSeek

export interface HideLevel {
  readonly critters: number
  readonly spots: number
  readonly peek: number
  readonly scale: number
}

export interface Critter {
  readonly color: BasicColor
  readonly peek: number
  readonly shift: number
}

export interface SpotPlace {
  readonly x: number
  readonly y: number
  readonly size: number
}

export interface HideSpot extends SpotPlace {
  readonly id: number
  readonly cover: HideCover
  readonly tall: SpotPlace
  readonly critter: Critter | null
}

export interface HideRound {
  readonly backdrop: HideBackdrop
  readonly spots: ReadonlyArray<HideSpot>
  readonly critters: number
}

export const hideLevel = (level: number): HideLevel => levelAt(Config.levels, level)

const rowsFor = (spots: number, rows: number): ReadonlyArray<number> => {
  const base = Math.floor(spots / rows)
  return Array.from({ length: rows }, (_, row) => base + (row < spots % rows ? 1 : 0))
}

const wideRows = (spots: number): number => (spots <= 5 ? 2 : 3)

const tallRows = (spots: number): number => Math.ceil(spots / (spots <= 6 ? 2 : TallHideScene.perRow))

const placeRows = (
  scene: HideSceneShape,
  rows: ReadonlyArray<number>,
  scale: number,
  wobble: (slot: number) => number
): ReadonlyArray<SpotPlace> =>
  rows.flatMap((count, row) => {
    const depth = rows.length === 1 ? 1 : row / (rows.length - 1)
    const y = scene.horizon + (scene.height - scene.horizon) * (0.38 + depth * 0.56)
    const slot = (scene.width - 16) / count
    const size = Math.min(HideScene.spotSize * scale * (0.72 + depth * 0.28), slot * 0.98)
    return Array.from({ length: count }, (_, column) => ({
      x: 8 + slot * (column + 0.5) + wobble(slot),
      y,
      size
    }))
  })

const rounded = (place: SpotPlace): SpotPlace => ({
  x: Math.round(place.x * 10) / 10,
  y: Math.round(place.y * 10) / 10,
  size: Math.round(place.size * 10) / 10
})

export const makeHideRound = (level: number, seed: number): HideRound => {
  const spec = hideLevel(level)
  const random = seededRandom(seed)
  const backdrop = HideBackdropIds[randomInt(random, 0, HideBackdropIds.length - 1)] ?? "meadow"
  const places = placeRows(
    HideScene,
    rowsFor(spec.spots, wideRows(spec.spots)),
    spec.scale,
    (slot) => (random() - 0.5) * slot * 0.3
  )
  const talls = placeRows(TallHideScene, rowsFor(spec.spots, tallRows(spec.spots)), spec.scale, () => 0)
  const hiding = new Set(
    shuffle(
      places.map((_, index) => index),
      random
    ).slice(0, spec.critters)
  )
  const colors = shuffle(CritterColors, random)
  let found = 0
  const spots = places.map((place, id): HideSpot => {
    const cover = HideCoverIds[randomInt(random, 0, HideCoverIds.length - 1)] ?? "bush"
    const critter = hiding.has(id)
      ? {
          color: colors[found++ % colors.length] ?? "blue",
          peek: spec.peek * (0.9 + random() * 0.2),
          shift: (random() - 0.5) * 0.5
        }
      : null
    return { id, cover, ...rounded(place), tall: rounded(talls[id] ?? place), critter }
  })
  return { backdrop, spots, critters: spec.critters }
}

export const spotHides = (round: HideRound, found: ReadonlyArray<number>, id: number): boolean => {
  const spot = round.spots.find((candidate) => candidate.id === id)
  return spot !== undefined && spot.critter !== null && !found.includes(id)
}

export const isSeekDone = (round: HideRound, found: ReadonlyArray<number>): boolean =>
  round.spots.every((spot) => spot.critter === null || found.includes(spot.id))
