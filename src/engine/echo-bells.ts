import { AppConfig } from "../config.ts"
import { randomInt, seededRandom } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.echoBells

export interface BellLevel {
  readonly bells: number
  readonly length: number
}

export interface BellTune {
  readonly bells: number
  readonly notes: ReadonlyArray<number>
}

export const bellLevel = (level: number): BellLevel => levelAt(Config.levels, level)

const nextNote = (notes: ReadonlyArray<number>, bells: number, random: () => number): number => {
  const last = notes.at(-1)
  const before = notes.at(-2)
  const pick = randomInt(random, 0, bells - 1)
  if (notes.length === 1 && pick === last) {
    return (pick + 1) % bells
  }
  return pick === last && pick === before ? (pick + 1 + randomInt(random, 0, bells - 2)) % bells : pick
}

export const makeTune = (level: number, seed: number): BellTune => {
  const spec = bellLevel(level)
  const random = seededRandom(seed)
  const notes: Array<number> = [randomInt(random, 0, spec.bells - 1)]
  while (notes.length < spec.length) {
    notes.push(nextNote(notes, spec.bells, random))
  }
  return { bells: spec.bells, notes }
}

export const tapFits = (tune: BellTune, step: number, bell: number): boolean => tune.notes[step] === bell

export const tuneDone = (tune: BellTune, step: number): boolean => step >= tune.notes.length
