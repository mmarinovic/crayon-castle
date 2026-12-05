import { hexToRgb, rgbToHex } from "./color.ts"
import type { Rgb } from "../domain/coloring.ts"
import { clamp } from "./geometry.ts"
import { seededRandom } from "./random.ts"
export type Ink = "cyan" | "magenta" | "yellow" | "paper"

export type Shape = "circle" | "square" | "triangle" | "bar" | "crescent" | "leaf"

export const Cyan = 1
export const Magenta = 2
export const Yellow = 4
const Blocked = 8

export interface Pose {
  readonly x: number
  readonly y: number
  readonly turn: number
}

export interface PlacedPlate extends Pose {
  readonly shape: Shape
  readonly ink: Ink
  readonly size: number
}

export interface InkPalette {
  readonly paper: string
  readonly cyan: string
  readonly magenta: string
  readonly yellow: string
}

export interface BedTransform {
  readonly turns: number
  readonly flip: boolean
  readonly inks: readonly [Ink, Ink, Ink]
}

const inkBit = (ink: Ink): number =>
  ink === "cyan" ? Cyan : ink === "magenta" ? Magenta : ink === "yellow" ? Yellow : Blocked

const turnPeriod = (shape: Shape): number =>
  shape === "circle" || shape === "square" ? 1 : shape === "bar" || shape === "leaf" ? 2 : 4

const insideShape = (shape: Shape, x: number, y: number): boolean => {
  switch (shape) {
    case "circle":
      return x * x + y * y <= 1
    case "square":
      return Math.max(Math.abs(x), Math.abs(y)) <= 0.82
    case "triangle":
      return y <= 0.8 && y >= -1 && Math.abs(x) <= (y + 1) / 1.8
    case "bar":
      return Math.abs(x) <= 1 && Math.abs(y) <= 0.4
    case "crescent":
      return x * x + y * y <= 1 && x * x + (y + 0.55) * (y + 0.55) > 0.64
    case "leaf":
      return (x + 0.55) * (x + 0.55) + y * y <= 1.3225 && (x - 0.55) * (x - 0.55) + y * y <= 1.3225
  }
}

const unturn = (x: number, y: number, turn: number): readonly [number, number] => {
  let px = x
  let py = y
  for (let step = 0; step < ((turn % 4) + 4) % 4; step++) {
    const next = py
    py = -px
    px = next
  }
  return [px, py]
}

export const covers = (plate: PlacedPlate, x: number, y: number): boolean => {
  const [lx, ly] = unturn((x - plate.x) / plate.size, (y - plate.y) / plate.size, plate.turn)
  return insideShape(plate.shape, lx, ly)
}

export const inksAt = (plates: ReadonlyArray<PlacedPlate>, x: number, y: number): number => {
  let mask = 0
  for (const plate of plates) {
    const bit = inkBit(plate.ink)
    if ((mask & bit) === 0 && covers(plate, x, y)) {
      mask += bit
    }
  }
  return (mask & Blocked) !== 0 ? 0 : mask
}

export const rasterize = (plates: ReadonlyArray<PlacedPlate>, grid: number, samples: number): Uint8Array => {
  const side = grid * samples
  const out = new Uint8Array(side * side)
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      out[row * side + col] = inksAt(plates, (col + 0.5) / samples, (row + 0.5) / samples)
    }
  }
  return out
}

export const printScore = (print: Uint8Array, target: Uint8Array): number => {
  let inked = 0
  let same = 0
  for (let index = 0; index < target.length; index++) {
    const mine = print[index] ?? 0
    const goal = target[index] ?? 0
    if (mine !== 0 || goal !== 0) {
      inked++
      if (mine === goal) {
        same++
      }
    }
  }
  return inked === 0 ? 1 : same / inked
}

export const inkMasks = (print: Uint8Array): ReadonlyArray<number> => [...new Set(print)].sort((a, b) => a - b)

export const layerCount = (mask: number): number =>
  ((mask & Cyan) !== 0 ? 1 : 0) + ((mask & Magenta) !== 0 ? 1 : 0) + ((mask & Yellow) !== 0 ? 1 : 0)

export const multiplyColors = (colors: ReadonlyArray<string>): string =>
  rgbToHex(
    colors.reduce<Rgb>(
      (sum, color) => {
        const { r, g, b } = hexToRgb(color)
        return { r: (sum.r * r) / 255, g: (sum.g * g) / 255, b: (sum.b * b) / 255 }
      },
      { r: 255, g: 255, b: 255 }
    )
  )

export const inkColor = (mask: number, palette: InkPalette): string => {
  const layers = [
    (mask & Cyan) !== 0 ? palette.cyan : null,
    (mask & Magenta) !== 0 ? palette.magenta : null,
    (mask & Yellow) !== 0 ? palette.yellow : null
  ].filter((color): color is string => color !== null)
  return multiplyColors([palette.paper, ...layers])
}

export const transformPose = (pose: Pose, grid: number, transform: BedTransform): Pose => {
  let x = pose.x
  let y = pose.y
  let turn = pose.turn
  if (transform.flip) {
    x = grid - x
    turn = 4 - turn
  }
  for (let step = 0; step < ((transform.turns % 4) + 4) % 4; step++) {
    const next = grid - y
    y = x
    x = next
    turn = turn + 1
  }
  return { x, y, turn: ((turn % 4) + 4) % 4 }
}

const transformInk = (ink: Ink, transform: BedTransform): Ink =>
  ink === "cyan"
    ? transform.inks[0]
    : ink === "magenta"
      ? transform.inks[1]
      : ink === "yellow"
        ? transform.inks[2]
        : ink

export const BedTransforms: ReadonlyArray<BedTransform> = (
  [
    ["cyan", "magenta", "yellow"],
    ["magenta", "yellow", "cyan"],
    ["yellow", "cyan", "magenta"],
    ["cyan", "yellow", "magenta"],
    ["yellow", "magenta", "cyan"],
    ["magenta", "cyan", "yellow"]
  ] as const
).flatMap((inks) => [0, 1, 2, 3].flatMap((turns) => [false, true].map((flip) => ({ turns, flip, inks }))))

const turnsNeeded = (shape: Shape, from: number, to: number): number => {
  const period = turnPeriod(shape)
  return (((to - from) % period) + period) % period
}

export interface PlateSpec {
  readonly shape: Shape
  readonly ink: Ink
  readonly size: number
  readonly target: Pose
  readonly fixed?: boolean
  readonly startTurn?: number
}

export const transformPlates = (
  plates: ReadonlyArray<PlateSpec>,
  grid: number,
  transform: BedTransform
): ReadonlyArray<PlateSpec> =>
  plates.map((plate) => {
    const target = transformPose(plate.target, grid, transform)
    const startTurn =
      plate.startTurn === undefined
        ? undefined
        : transformPose({ x: 0, y: 0, turn: plate.startTurn }, grid, transform).turn
    const base = { ...plate, ink: transformInk(plate.ink, transform), target }
    return startTurn === undefined ? base : { ...base, startTurn }
  })

export const placeAt = (plate: PlateSpec, pose: Pose): PlacedPlate => ({
  shape: plate.shape,
  ink: plate.ink,
  size: plate.size,
  x: pose.x,
  y: pose.y,
  turn: pose.turn
})

export const targetPrint = (plates: ReadonlyArray<PlateSpec>): ReadonlyArray<PlacedPlate> =>
  plates.map((plate) => placeAt(plate, plate.target))

export const isPlateHome = (plate: PlateSpec, pose: Pose): boolean =>
  pose.x === plate.target.x && pose.y === plate.target.y && turnsNeeded(plate.shape, pose.turn, plate.target.turn) === 0

export interface PlateSlot extends Pose {
  readonly onBed: boolean
}

export interface BedRules {
  readonly grid: number
  readonly magnet: number
  readonly edgeSlack: number
}

export const roundTransform = (
  levelIndex: number,
  roundIndex: number,
  transforms: ReadonlyArray<BedTransform>
): BedTransform | undefined =>
  transforms[Math.floor(seededRandom(roundIndex * 4447 + levelIndex * 17 + 3)() * transforms.length)]

export const startSlots = (plates: ReadonlyArray<PlateSpec>): ReadonlyArray<PlateSlot> =>
  plates.map((plate) =>
    plate.fixed === true
      ? { ...plate.target, onBed: true }
      : { x: plate.target.x, y: plate.target.y, turn: plate.startTurn ?? plate.target.turn, onBed: false }
  )

export const slotPoses = (slots: ReadonlyArray<PlateSlot>): ReadonlyArray<Pose | null> =>
  slots.map((slot) => (slot.onBed ? { x: slot.x, y: slot.y, turn: slot.turn } : null))

export const pressedPlates = (
  plates: ReadonlyArray<PlateSpec>,
  slots: ReadonlyArray<PlateSlot>
): ReadonlyArray<PlacedPlate> =>
  plates.flatMap((plate, index) => {
    const slot = slots[index]
    return slot === undefined || !slot.onBed ? [] : [placeAt(plate, slot)]
  })

export const fewestMoves = (plates: ReadonlyArray<PlateSpec>): number =>
  plates.reduce(
    (sum, plate) =>
      plate.fixed === true
        ? sum
        : sum + 1 + turnsNeeded(plate.shape, plate.startTurn ?? plate.target.turn, plate.target.turn),
    0
  )

export const snapPoint = (
  plate: PlateSpec,
  x: number,
  y: number,
  guided: boolean,
  rules: BedRules
): { readonly x: number; readonly y: number } | null => {
  const { grid, magnet, edgeSlack } = rules
  if (x < -edgeSlack || y < -edgeSlack || x > grid + edgeSlack || y > grid + edgeSlack) {
    return null
  }
  if (guided && Math.hypot(x - plate.target.x, y - plate.target.y) <= magnet) {
    return { x: plate.target.x, y: plate.target.y }
  }
  const toCell = (value: number) => clamp(Math.round(value), 1, grid - 1)
  return { x: toCell(x), y: toCell(y) }
}

export const placeOnBed = (plate: PlateSpec, slot: PlateSlot, guided: boolean, grid: number): PlateSlot => ({
  ...slot,
  ...(guided ? { x: plate.target.x, y: plate.target.y } : { x: grid / 2, y: grid / 2 }),
  onBed: true
})

export const releasePlate = (
  plate: PlateSpec,
  slot: PlateSlot,
  drop: { readonly x: number; readonly y: number; readonly moved: boolean },
  guided: boolean,
  rules: BedRules
): PlateSlot => {
  if (!drop.moved) {
    return slot.onBed ? { ...slot, turn: slot.turn + 1 } : placeOnBed(plate, slot, guided, rules.grid)
  }
  const snapped = snapPoint(plate, drop.x, drop.y, guided, rules)
  return snapped === null ? { ...slot, onBed: false } : { ...slot, ...snapped, onBed: true }
}

export const mixedInks = (print: Uint8Array): ReadonlyArray<number> =>
  inkMasks(print).filter((mask) => layerCount(mask) >= 2)

export const hintPlate = (plates: ReadonlyArray<PlateSpec>, slots: ReadonlyArray<PlateSlot>): number | null => {
  const index = plates.findIndex((plate, at) => {
    const slot = slots[at]
    return plate.fixed !== true && (slot === undefined || !slot.onBed || !isPlateHome(plate, slot))
  })
  return index < 0 ? null : index
}

export const isWaiting = (plates: ReadonlyArray<PlateSpec>, slots: ReadonlyArray<PlateSlot>): boolean =>
  plates.some((plate, index) => plate.fixed !== true && slots[index]?.onBed !== true)
