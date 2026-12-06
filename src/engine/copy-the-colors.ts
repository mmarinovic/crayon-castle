import { AppConfig } from "../config.ts"
import { CopyDrawings, CopyPictureIds, FamilyShades, ShadeFamilies } from "../constants/copy-the-colors.ts"
import type { CopyPicture, CopyShade } from "../constants/copy-the-colors.ts"
import { randomInt, seededRandom, shuffle } from "./random.ts"
import { levelAt } from "./staircase.ts"

const Config = AppConfig.copyTheColors

export interface CopyLevel {
  readonly areas: number
  readonly crayons: number
  readonly near: number
}

export interface CopyRound {
  readonly picture: CopyPicture
  readonly colors: Readonly<Record<string, CopyShade>>
  readonly open: ReadonlyArray<string>
  readonly crayons: ReadonlyArray<CopyShade>
}

export const copyLevel = (level: number): CopyLevel => levelAt(Config.levels, level)

export const pictureAt = (seed: number, round: number): CopyPicture => {
  const order = shuffle(CopyPictureIds, seededRandom(seed))
  return order[round % order.length] ?? "fish"
}

export const makeCopyRound = (level: number, seed: number, round: number): CopyRound => {
  const spec = copyLevel(level)
  const picture = pictureAt(seed, round)
  const random = seededRandom(seed * 31 + round * 7919 + 3)
  const near = Math.min(spec.near, Math.floor(spec.crayons / 2))
  const families = shuffle(ShadeFamilies, random)
  const paired = families.slice(0, near).flatMap((family) => FamilyShades[family])
  const single = families.slice(near, near + spec.crayons - near * 2).map((family) => FamilyShades[family][0])
  const crayons = [...paired, ...single]
  const areas = CopyDrawings[picture].areas.map((area) => area.id)
  const open = shuffle(areas, random).slice(0, spec.areas)
  const firsts = [...paired, ...shuffle(single, random)]
  const colors: Record<string, CopyShade> = {}
  open.forEach((area, index) => {
    colors[area] = firsts[index] ?? crayons[randomInt(random, 0, crayons.length - 1)] ?? "red"
  })
  areas
    .filter((area) => !open.includes(area))
    .forEach((area) => {
      colors[area] = crayons[randomInt(random, 0, crayons.length - 1)] ?? "red"
    })
  return { picture, colors, open: areas.filter((area) => open.includes(area)), crayons: shuffle(crayons, random) }
}

export const targetOf = (round: CopyRound, area: string): CopyShade | null => round.colors[area] ?? null

export const copyFits = (round: CopyRound, area: string, color: string): boolean => targetOf(round, area) === color

export const isCopyDone = (round: CopyRound, painted: ReadonlyArray<string>): boolean =>
  round.open.every((area) => painted.includes(area))
