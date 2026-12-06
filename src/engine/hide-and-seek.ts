import { AppConfig } from "../config.ts"
import type { BasicColor } from "../constants/basic-colors.ts"
import { CritterColors, HideBackdropIds, HideCoverIds, HideScene } from "../constants/hide-and-seek.ts"
import type { HideBackdrop, HideCover } from "../constants/hide-and-seek.ts"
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

export interface HideSpot {
  readonly id: number
  readonly cover: HideCover
  readonly x: number
  readonly y: number
  readonly size: number
  readonly critter: Critter | null
}

export interface HideRound {
  readonly backdrop: HideBackdrop
  readonly spots: ReadonlyArray<HideSpot>
  readonly critters: number
}

export const hideLevel = (level: number): HideLevel => levelAt(Config.levels, level)

const rowsFor = (spots: number): ReadonlyArray<number> => {
  const rows = spots <= 5 ? 2 : 3
  const base = Math.floor(spots / rows)
  return Array.from({ length: rows }, (_, row) => base + (row < spots % rows ? 1 : 0))
}

export const makeHideRound = (level: number, seed: number): HideRound => {
  const spec = hideLevel(level)
  const random = seededRandom(seed)
  const backdrop = HideBackdropIds[randomInt(random, 0, HideBackdropIds.length - 1)] ?? "meadow"
  const rows = rowsFor(spec.spots)
  const places = rows.flatMap((count, row) => {
    const depth = rows.length === 1 ? 1 : row / (rows.length - 1)
    const y = HideScene.horizon + (HideScene.height - HideScene.horizon) * (0.38 + depth * 0.56)
    const size = HideScene.spotSize * spec.scale * (0.72 + depth * 0.28)
    const slot = (HideScene.width - 16) / count
    return Array.from({ length: count }, (_, column) => ({
      x: 8 + slot * (column + 0.5) + (random() - 0.5) * slot * 0.3,
      y,
      size
    }))
  })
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
    return {
      id,
      cover,
      x: Math.round(place.x * 10) / 10,
      y: Math.round(place.y * 10) / 10,
      size: Math.round(place.size * 10) / 10,
      critter
    }
  })
  return { backdrop, spots, critters: spec.critters }
}

export const spotHides = (round: HideRound, found: ReadonlyArray<number>, id: number): boolean => {
  const spot = round.spots.find((candidate) => candidate.id === id)
  return spot !== undefined && spot.critter !== null && !found.includes(id)
}

export const isSeekDone = (round: HideRound, found: ReadonlyArray<number>): boolean =>
  round.spots.every((spot) => spot.critter === null || found.includes(spot.id))
