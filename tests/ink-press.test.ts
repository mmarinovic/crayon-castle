import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { hexToRgb } from "../src/engine/color.ts"
import { InkLevels, InkPalettes } from "../src/constants/ink-press.ts"
import { ageStartLevel } from "../src/engine/level-session.ts"
import {
  BedTransforms,
  covers,
  Cyan,
  fewestMoves,
  hintPlate,
  isWaiting,
  mixedInks,
  placeOnBed,
  pressedPlates,
  releasePlate,
  roundTransform,
  snapPoint,
  startSlots,
  inkColor,
  inkMasks,
  inksAt,
  layerCount,
  Magenta,
  multiplyColors,
  placeAt,
  printScore,
  rasterize,
  targetPrint,
  transformPlates,
  transformPose,
  Yellow
} from "../src/engine/ink-press.ts"
import type { PlacedPlate, PlateSpec } from "../src/engine/ink-press.ts"

const { grid, samples, matchScore } = AppConfig.inkPress

const channels = (hex: string) => {
  const { r, g, b } = hexToRgb(hex)
  return [r, g, b] as const
}

test("multiplying inks only ever gets darker", () => {
  assert.equal(multiplyColors(["#ffffff", "#ffffff"]), "#ffffff")
  assert.equal(multiplyColors(["#ff0000", "#00ff00"]), "#000000")
  assert.equal(multiplyColors(["#808080", "#ffffff"]), "#808080")
})

test("cyan and yellow print green, cyan and magenta print blue, magenta and yellow print red", () => {
  const [gr, gg, gb] = channels(inkColor(Cyan | Yellow, InkPalettes))
  assert.ok(gg > gr && gg > gb)
  const [br, bg, bb] = channels(inkColor(Cyan | Magenta, InkPalettes))
  assert.ok(bb > br && bb > bg)
  const [rr, rg, rb] = channels(inkColor(Magenta | Yellow, InkPalettes))
  assert.ok(rr > rg && rr > rb)
})

test("all three inks make a dark charcoal and no ink leaves the paper", () => {
  const dark = channels(inkColor(Cyan | Magenta | Yellow, InkPalettes))
  assert.ok(dark.every((part) => part < 70))
  assert.equal(inkColor(0, InkPalettes), InkPalettes.paper)
})

const sum = (hex: string) => channels(hex).reduce((total, part) => total + part, 0)

test("each extra layer is darker than the one below", () => {
  assert.ok(sum(inkColor(Cyan, InkPalettes)) > sum(inkColor(Cyan | Yellow, InkPalettes)))
  assert.ok(sum(inkColor(Cyan | Yellow, InkPalettes)) > sum(inkColor(Cyan | Magenta | Yellow, InkPalettes)))
})

test("ink only changes inside the overlap", () => {
  const plates: ReadonlyArray<PlacedPlate> = [
    { shape: "circle", ink: "cyan", size: 2, x: 3, y: 4, turn: 0 },
    { shape: "circle", ink: "yellow", size: 2, x: 5, y: 4, turn: 0 }
  ]
  assert.equal(inksAt(plates, 2, 4), Cyan)
  assert.equal(inksAt(plates, 4, 4), Cyan | Yellow)
  assert.equal(inksAt(plates, 6, 4), Yellow)
  assert.equal(inksAt(plates, 4, 0.5), 0)
})

test("a paper mask keeps its spot clean", () => {
  const plates: ReadonlyArray<PlacedPlate> = [
    { shape: "square", ink: "magenta", size: 3, x: 4, y: 4, turn: 0 },
    { shape: "circle", ink: "paper", size: 1, x: 4, y: 4, turn: 0 }
  ]
  assert.equal(inksAt(plates, 4, 4), 0)
  assert.equal(inksAt(plates, 2, 4), Magenta)
})

test("turning a plate turns its shape", () => {
  const bar = { shape: "bar" as const, ink: "cyan" as const, size: 2, x: 4, y: 4 }
  assert.ok(covers({ ...bar, turn: 0 }, 5.8, 4))
  assert.ok(!covers({ ...bar, turn: 1 }, 5.8, 4))
  assert.ok(covers({ ...bar, turn: 1 }, 4, 5.8))
  const triangle = { shape: "triangle" as const, ink: "cyan" as const, size: 2, x: 4, y: 4 }
  assert.ok(covers({ ...triangle, turn: 0 }, 4, 2.2))
  assert.ok(!covers({ ...triangle, turn: 2 }, 4, 2.2))
})

test("a print scores how close it is to the target", () => {
  const target = rasterize([{ shape: "circle", ink: "cyan", size: 2, x: 4, y: 4, turn: 0 }], grid, samples)
  assert.equal(printScore(target, target), 1)
  const moved = rasterize([{ shape: "circle", ink: "cyan", size: 2, x: 5, y: 4, turn: 0 }], grid, samples)
  assert.ok(printScore(moved, target) < matchScore)
  assert.ok(printScore(new Uint8Array(target.length), target) === 0)
})

test("turning the bed keeps poses on the grid", () => {
  for (const transform of BedTransforms) {
    const pose = transformPose({ x: 3, y: 5, turn: 1 }, grid, transform)
    assert.ok(Number.isInteger(pose.x) && pose.x >= 0 && pose.x <= grid)
    assert.ok(Number.isInteger(pose.y) && pose.y >= 0 && pose.y <= grid)
    assert.ok(pose.turn >= 0 && pose.turn < 4)
  }
})

test("every level makes a new color in an overlap and matches only when placed", () => {
  InkLevels.forEach((level) => {
    for (const transform of BedTransforms) {
      const plates = transformPlates(level.plates, grid, transform)
      const goal = rasterize(targetPrint(plates), grid, samples)
      assert.ok(inkMasks(goal).some((mask) => layerCount(mask) >= 2))
      const fixedOnly = rasterize(
        plates.filter((plate) => plate.fixed === true).map((plate) => placeAt(plate, plate.target)),
        grid,
        samples
      )
      assert.ok(printScore(fixedOnly, goal) < matchScore)
      plates.forEach((plate, index) => {
        if (plate.fixed === true) {
          return
        }
        const x = plate.target.x + (plate.target.x < grid ? 1 : -1)
        const nudged = targetPrint(plates).map((placed, at) => (at === index ? { ...placed, x } : placed))
        assert.ok(printScore(rasterize(nudged, grid, samples), goal) < matchScore)
      })
    }
  })
})

test("rotated plates must be turned before they match", () => {
  InkLevels.forEach((level) => {
    const plates = level.plates
    const start = plates.map((plate) => placeAt(plate, { ...plate.target, turn: plate.startTurn ?? plate.target.turn }))
    const needsTurn = plates.some((plate) => plate.startTurn !== undefined)
    const score = printScore(rasterize(start, grid, samples), rasterize(targetPrint(plates), grid, samples))
    assert.equal(score < matchScore, needsTurn)
  })
})

const ladder = AppConfig.inkPress.ladder
const firstIndex = (band: "5-6" | "7-8") => ageStartLevel(band, [], ladder) - 1

test("the ink press ladder has one level per table level", () => {
  assert.equal(ladder.maxLevel, InkLevels.length)
})

test("the youngest levels show guides and the oldest use masks", () => {
  assert.ok(InkLevels.slice(0, firstIndex("5-6")).every((level) => level.guides))
  assert.ok(InkLevels.slice(firstIndex("5-6")).every((level) => !level.guides))
  assert.ok(
    InkLevels.slice(firstIndex("7-8") + 1).every((level) => level.plates.some((plate) => plate.ink === "paper"))
  )
})

const bed = AppConfig.inkPress
const fixed: PlateSpec = { shape: "circle", ink: "yellow", size: 2, target: { x: 3, y: 4, turn: 0 }, fixed: true }
const loose: PlateSpec = { shape: "bar", ink: "cyan", size: 2, target: { x: 5, y: 4, turn: 1 }, startTurn: 0 }

test("a table starts with fixed plates on the bed and the rest in the rack at their start turn", () => {
  const slots = startSlots([fixed, loose])
  assert.deepEqual(slots, [
    { x: 3, y: 4, turn: 0, onBed: true },
    { x: 5, y: 4, turn: 0, onBed: false }
  ])
  assert.equal(isWaiting([fixed, loose], slots), true)
  assert.equal(pressedPlates([fixed, loose], slots).length, 1)
  assert.equal(hintPlate([fixed, loose], slots), 1)
  assert.equal(fewestMoves([fixed, loose]), 1 + 1)
})

test("drops snap to the target inside the magnet, to a grid point outside it, and off the bed past its edge", () => {
  assert.deepEqual(snapPoint(loose, 5.9, 4.4, true, bed), { x: 5, y: 4 })
  assert.deepEqual(snapPoint(loose, 5.9, 4.4, false, bed), { x: 6, y: 4 })
  assert.deepEqual(snapPoint(loose, 0.1, 7.9, false, bed), { x: 1, y: bed.grid - 1 })
  assert.equal(snapPoint(loose, -1, 4, true, bed), null)
  assert.equal(snapPoint(loose, 4, bed.grid + 1, true, bed), null)
})

test("tapping a plate on the bed turns it and tapping one in the rack lays it down", () => {
  const [, rack] = startSlots([fixed, loose])
  assert.ok(rack)
  const laid = releasePlate(loose, rack, { x: 0, y: 0, moved: false }, true, bed)
  assert.deepEqual(laid, { x: 5, y: 4, turn: 0, onBed: true })
  assert.deepEqual(placeOnBed(loose, rack, false, bed.grid), { x: bed.grid / 2, y: bed.grid / 2, turn: 0, onBed: true })
  const turned = releasePlate(loose, laid, { x: 0, y: 0, moved: false }, true, bed)
  assert.equal(turned.turn, 1)
  assert.equal(hintPlate([fixed, loose], [startSlots([fixed])[0] ?? laid, turned]), null)
  assert.equal(releasePlate(loose, turned, { x: -2, y: 3, moved: true }, true, bed).onBed, false)
})

test("only overlaps of two or more inks count as new mixed colors", () => {
  const print = rasterize([placeAt(fixed, fixed.target), placeAt(loose, { x: 4, y: 4, turn: 0 })], grid, samples)
  const mixed = mixedInks(print)
  assert.ok(mixed.length > 0)
  assert.ok(mixed.every((mask) => layerCount(mask) >= 2))
  assert.ok(inkMasks(print).some((mask) => layerCount(mask) === 1))
})

test("each round picks its bed transform from its level and round", () => {
  assert.equal(roundTransform(2, 5, BedTransforms), roundTransform(2, 5, BedTransforms))
  const picked = roundTransform(0, 0, BedTransforms)
  assert.ok(picked && BedTransforms.includes(picked))
  assert.equal(roundTransform(0, 0, []), undefined)
})
