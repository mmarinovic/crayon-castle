import { mixPaint, NoDrops } from "./mix.ts"
import type { Drops, PaintCornerColors } from "./mix.ts"
import { seededRandom, shuffle } from "./random.ts"

export const WheelColorIds = [
  "red",
  "red-orange",
  "orange",
  "yellow-orange",
  "yellow",
  "yellow-green",
  "green",
  "blue-green",
  "blue",
  "blue-violet",
  "purple",
  "red-violet"
] as const
export type WheelColorId = (typeof WheelColorIds)[number]

export type WheelRing = "primary" | "secondary" | "tertiary"

export interface WheelSlot {
  readonly id: WheelColorId
  readonly index: number
  readonly ring: WheelRing
  readonly recipe: Partial<Drops>
}

const ringOf = (index: number): WheelRing => (index % 4 === 0 ? "primary" : index % 2 === 0 ? "secondary" : "tertiary")

const Recipes: Readonly<Record<WheelColorId, Partial<Drops>>> = {
  red: { red: 1 },
  "red-orange": { red: 2, yellow: 1 },
  orange: { red: 1, yellow: 1 },
  "yellow-orange": { red: 1, yellow: 2 },
  yellow: { yellow: 1 },
  "yellow-green": { yellow: 2, blue: 1 },
  green: { yellow: 1, blue: 1 },
  "blue-green": { yellow: 1, blue: 2 },
  blue: { blue: 1 },
  "blue-violet": { red: 1, blue: 2 },
  purple: { red: 1, blue: 1 },
  "red-violet": { red: 2, blue: 1 }
}

export const WheelSlots: ReadonlyArray<WheelSlot> = WheelColorIds.map((id, index) => ({
  id,
  index,
  ring: ringOf(index),
  recipe: Recipes[id]
}))

const WheelSize = WheelSlots.length

const slotAt = (index: number): WheelSlot => {
  const id = WheelColorIds[((index % WheelSize) + WheelSize) % WheelSize] ?? "red"
  return { id, index: WheelColorIds.indexOf(id), ring: ringOf(WheelColorIds.indexOf(id)), recipe: Recipes[id] }
}

export const slotOf = (id: WheelColorId): WheelSlot => slotAt(WheelColorIds.indexOf(id))

export const isWheelColorId = (value: string): value is WheelColorId =>
  WheelColorIds.some((candidate) => candidate === value)

export const wheelColor = (id: WheelColorId, corners: PaintCornerColors): string =>
  mixPaint({ ...NoDrops, ...Recipes[id] }, corners) ?? corners.white

export const slotsOfRing = (ring: WheelRing): ReadonlyArray<WheelColorId> =>
  WheelSlots.flatMap((slot) => (slot.ring === ring ? [slot.id] : []))

export const complementOf = (id: WheelColorId): WheelColorId => slotAt(slotOf(id).index + WheelSize / 2).id

export const neighboursOf = (id: WheelColorId): readonly [WheelColorId, WheelColorId] => {
  const index = slotOf(id).index
  return [slotAt(index - 1).id, slotAt(index + 1).id]
}

export const PrimaryIds = ["red", "yellow", "blue"] as const
export type PrimaryId = (typeof PrimaryIds)[number]

const isPrimaryId = (value: string): value is PrimaryId => PrimaryIds.some((primary) => primary === value)

export const mixPrimaries = (first: PrimaryId, second: PrimaryId): WheelColorId | null => {
  if (first === second) {
    return null
  }
  const pair = [first, second].sort().join("+")
  return pair === "red+yellow" ? "orange" : pair === "blue+yellow" ? "green" : "purple"
}

export const parentsOf = (id: WheelColorId): readonly [PrimaryId, PrimaryId] | null =>
  id === "orange" ? ["red", "yellow"] : id === "green" ? ["yellow", "blue"] : id === "purple" ? ["red", "blue"] : null

export const WheelLevels = ["primaries", "secondaries", "tertiaries", "friends"] as const
export type WheelLevel = (typeof WheelLevels)[number]

export const targetsOf = (level: WheelLevel): ReadonlyArray<WheelColorId> =>
  level === "primaries"
    ? slotsOfRing("primary")
    : level === "secondaries"
      ? slotsOfRing("secondary")
      : level === "tertiaries"
        ? slotsOfRing("tertiary")
        : []

export const filledAtStart = (level: WheelLevel): ReadonlyArray<WheelColorId> =>
  level === "primaries"
    ? []
    : level === "secondaries"
      ? slotsOfRing("primary")
      : level === "tertiaries"
        ? [...slotsOfRing("primary"), ...slotsOfRing("secondary")]
        : WheelColorIds

export const FriendRounds: ReadonlyArray<WheelColorId> = [
  "red",
  "yellow",
  "blue",
  "yellow-orange",
  "blue-green",
  "red-violet"
]

export interface WheelPoint {
  readonly x: number
  readonly y: number
}

export interface WheelGeometry {
  readonly center: number
  readonly inner: number
  readonly outer: number
  readonly gap: number
}

const angleOf = (index: number, offset: number): number => ((index + offset) * 360) / WheelSize - 90

const polar = (center: number, radius: number, degrees: number): WheelPoint => {
  const radians = (degrees * Math.PI) / 180
  return {
    x: Math.round((center + radius * Math.cos(radians)) * 100) / 100,
    y: Math.round((center + radius * Math.sin(radians)) * 100) / 100
  }
}

export const wedgePath = (index: number, geometry: WheelGeometry): string => {
  const half = 180 / WheelSize - geometry.gap / 2
  const middle = angleOf(index, 0)
  const start = middle - half
  const end = middle + half
  const outerStart = polar(geometry.center, geometry.outer, start)
  const outerEnd = polar(geometry.center, geometry.outer, end)
  const innerEnd = polar(geometry.center, geometry.inner, end)
  const innerStart = polar(geometry.center, geometry.inner, start)
  return [
    `M${outerStart.x} ${outerStart.y}`,
    `A${geometry.outer} ${geometry.outer} 0 0 1 ${outerEnd.x} ${outerEnd.y}`,
    `L${innerEnd.x} ${innerEnd.y}`,
    `A${geometry.inner} ${geometry.inner} 0 0 0 ${innerStart.x} ${innerStart.y}`,
    "Z"
  ].join(" ")
}

export const wedgeCenter = (index: number, geometry: WheelGeometry): WheelPoint =>
  polar(geometry.center, (geometry.inner + geometry.outer) / 2, angleOf(index, 0))

export const WheelNotices = ["made", "same", "already"] as const
export type WheelNotice = (typeof WheelNotices)[number]

export type WheelCue = "blip" | "pop" | "fanfare"

export interface WheelRound {
  readonly level: WheelLevel | null
  readonly placed: ReadonlyArray<WheelColorId>
  readonly selected: WheelColorId | null
  readonly bowl: ReadonlyArray<PrimaryId>
  readonly fresh: WheelColorId | null
  readonly wrong: WheelColorId | null
  readonly wiggles: number
  readonly misses: number
  readonly hint: boolean
  readonly notice: WheelNotice | null
  readonly friendRound: number
  readonly friendFound: boolean
  readonly sparkles: ReadonlyArray<WheelColorId>
  readonly sparkleKey: number
  readonly spins: number
  readonly seed: number
}

export interface WheelOutcome {
  readonly fields: Partial<WheelRound>
  readonly cue: WheelCue | null
  readonly finished: boolean
  readonly waitForFriends: boolean
}

export const startRound = (level: WheelLevel, seed: number): Omit<WheelRound, "wiggles" | "sparkleKey"> => ({
  level,
  placed: filledAtStart(level),
  selected: null,
  bowl: [],
  fresh: null,
  wrong: null,
  misses: 0,
  hint: false,
  notice: null,
  friendRound: 0,
  friendFound: false,
  sparkles: [],
  spins: 0,
  seed
})

export const nextLevel = (level: WheelLevel | null): WheelLevel | undefined =>
  WheelLevels[(level === null ? -1 : WheelLevels.indexOf(level)) + 1]

export const trayOf = (round: WheelRound): ReadonlyArray<WheelColorId> => {
  if (round.level === null || round.level === "friends") {
    return []
  }
  return round.level === "secondaries" ? PrimaryIds : shuffle(targetsOf(round.level), seededRandom(round.seed))
}

export const isFinished = (round: WheelRound): boolean =>
  round.level === "friends"
    ? round.friendRound >= FriendRounds.length
    : round.level !== null && targetsOf(round.level).every((id) => round.placed.includes(id))

export const wheelFull = (round: WheelRound): boolean => WheelColorIds.every((id) => round.placed.includes(id))

export const mixedOf = (bowl: ReadonlyArray<PrimaryId>): WheelColorId | null => {
  const [first, second] = bowl
  return first === undefined || second === undefined ? null : mixPrimaries(first, second)
}

export const nextTarget = (round: WheelRound): WheelColorId | null => {
  if (round.level === "friends") {
    const asked = FriendRounds[round.friendRound]
    return asked === undefined || round.friendFound ? null : complementOf(asked)
  }
  if (round.level === "secondaries") {
    const mixed = mixedOf(round.bowl)
    return mixed ?? targetsOf("secondaries").find((id) => !round.placed.includes(id)) ?? null
  }
  return trayOf(round).find((id) => !round.placed.includes(id)) ?? null
}

export const quiet = (fields: Partial<WheelRound>, cue: WheelCue | null = null): WheelOutcome => ({
  fields,
  cue,
  finished: false,
  waitForFriends: false
})

const missed = (round: WheelRound, slot: WheelColorId | null, hintAfter: number): WheelOutcome => {
  const misses = round.misses + 1
  return quiet({
    wrong: slot,
    wiggles: round.wiggles + 1,
    misses,
    hint: round.hint || misses >= hintAfter,
    selected: null
  })
}

const placeOnWheel = (round: WheelRound, item: WheelColorId, slot: WheelColorId, hintAfter: number): WheelOutcome => {
  if (round.level === null || !targetsOf(round.level).includes(item) || round.placed.includes(item)) {
    return quiet({ selected: null })
  }
  if (item !== slot) {
    return missed(round, slot, hintAfter)
  }
  const placed = [...round.placed, item]
  const next = { ...round, placed }
  const finished = isFinished(next)
  return {
    fields: {
      placed,
      fresh: item,
      wrong: null,
      misses: 0,
      hint: false,
      selected: null,
      bowl: round.level === "secondaries" ? [] : round.bowl,
      notice: null,
      sparkles: finished ? [] : [item],
      sparkleKey: round.sparkleKey + 1,
      spins: finished && wheelFull(next) ? round.spins + 1 : round.spins
    },
    cue: finished ? "fanfare" : "pop",
    finished,
    waitForFriends: false
  }
}

const pourInBowl = (round: WheelRound, paint: PrimaryId): WheelOutcome => {
  if (round.level !== "secondaries" || mixedOf(round.bowl) !== null) {
    return quiet({ selected: null })
  }
  if (round.bowl.includes(paint)) {
    return quiet({ notice: "same", selected: null }, "blip")
  }
  const bowl = [...round.bowl, paint]
  const mixed = mixedOf(bowl)
  if (mixed !== null && round.placed.includes(mixed)) {
    return quiet(
      { bowl: [], notice: "already", selected: null, sparkles: [mixed], sparkleKey: round.sparkleKey + 1 },
      "blip"
    )
  }
  return quiet(
    { bowl, notice: mixed === null ? null : "made", selected: null, hint: false },
    mixed === null ? "blip" : "pop"
  )
}

const guessFriend = (round: WheelRound, id: WheelColorId, hintAfter: number): WheelOutcome => {
  const asked = FriendRounds[round.friendRound]
  if (asked === undefined || round.friendFound || id === asked) {
    return quiet({})
  }
  if (id !== complementOf(asked)) {
    return missed(round, id, hintAfter)
  }
  return {
    fields: {
      friendFound: true,
      misses: 0,
      hint: false,
      wrong: null,
      sparkles: [asked, id],
      sparkleKey: round.sparkleKey + 1
    },
    cue: "pop",
    finished: false,
    waitForFriends: true
  }
}

export const dropPaint = (round: WheelRound, item: WheelColorId, target: string, hintAfter: number): WheelOutcome => {
  if (target === "bowl") {
    return isPrimaryId(item) ? pourInBowl(round, item) : quiet({ selected: null })
  }
  if (!isWheelColorId(target)) {
    return quiet({ selected: null })
  }
  if (round.level === "secondaries" && isPrimaryId(item)) {
    return quiet({ selected: null })
  }
  return placeOnWheel(round, item, target, hintAfter)
}

export const tapSlot = (round: WheelRound, id: WheelColorId, hintAfter: number): WheelOutcome => {
  if (isFinished(round) || round.level === null) {
    return round.placed.includes(id)
      ? quiet({ sparkles: [id], sparkleKey: round.sparkleKey + 1, fresh: null }, "blip")
      : quiet({})
  }
  if (round.level === "friends") {
    return guessFriend(round, id, hintAfter)
  }
  if (round.selected === null || round.placed.includes(id) || !targetsOf(round.level).includes(id)) {
    return round.placed.includes(id)
      ? quiet({ sparkles: [id], sparkleKey: round.sparkleKey + 1, fresh: null }, "blip")
      : quiet({})
  }
  return dropPaint(round, round.selected, id, hintAfter)
}

export const tapBowl = (round: WheelRound, hintAfter: number): WheelOutcome =>
  round.selected !== null && isPrimaryId(round.selected)
    ? dropPaint(round, round.selected, "bowl", hintAfter)
    : quiet({})

export const nextFriend = (round: WheelRound): WheelOutcome => {
  const friendRound = round.friendRound + 1
  const finished = isFinished({ ...round, friendRound })
  return {
    fields: {
      friendRound,
      friendFound: false,
      sparkles: finished ? WheelColorIds : [],
      sparkleKey: round.sparkleKey + 1,
      spins: finished ? round.spins + 1 : round.spins
    },
    cue: finished ? "fanfare" : null,
    finished,
    waitForFriends: false
  }
}
