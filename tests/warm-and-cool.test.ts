import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { Crayons } from "../src/constants/palette.ts"
import { BasicCoolColors, BasicWarmColors, TrickyColors } from "../src/constants/warm-and-cool.ts"
import {
  colorsOf,
  crayonsFor,
  dealItems,
  fitsSide,
  hintSide,
  hueOf,
  isRoundFinished,
  nearestSide,
  nextWarmCoolLevel,
  paintPart,
  paletteFor,
  pickCrayon,
  sortInto,
  startRound,
  temperatureOf,
  waitingItems
} from "../src/engine/warm-and-cool.ts"
import type { WarmCoolRound, WarmCoolRules } from "../src/engine/warm-and-cool.ts"

const bounds = AppConfig.warmAndCool.bounds
const crayon = (id: string) => Crayons.find((item) => item.id === id)?.ink ?? ""

test("hue is read from the color", () => {
  assert.equal(Math.round(hueOf("#ff0000").hue), 0)
  assert.equal(Math.round(hueOf("#00ff00").hue), 120)
  assert.equal(Math.round(hueOf("#0000ff").hue), 240)
  assert.equal(hueOf("#808080").saturation, 0)
})

test("reds, oranges and yellows are warm, and blues, greens and purples are cool", () => {
  for (const id of ["red", "orange", "yellow", "coral", "gold", "pink", "peach"]) {
    assert.equal(temperatureOf(crayon(id), bounds), "warm", id)
  }
  for (const id of ["blue", "green", "purple", "teal", "navy", "sky-blue", "lavender"]) {
    assert.equal(temperatureOf(crayon(id), bounds), "cool", id)
  }
})

test("grays are neither warm nor cool", () => {
  assert.equal(temperatureOf(crayon("gray"), bounds), "neutral")
  assert.equal(temperatureOf("#ffffff", bounds), "neutral")
})

test("yellow-green and magenta sit in between", () => {
  assert.equal(temperatureOf(crayon("lime"), bounds), "between")
  assert.equal(temperatureOf("#D81B9C", bounds), "between")
})

test("the basic colors sort clearly", () => {
  for (const color of BasicWarmColors) {
    assert.equal(temperatureOf(color, bounds), "warm", color)
    assert.ok(fitsSide(color, "warm", false, bounds))
    assert.ok(!fitsSide(color, "cool", true, bounds))
  }
  for (const color of BasicCoolColors) {
    assert.equal(temperatureOf(color, bounds), "cool", color)
    assert.ok(fitsSide(color, "cool", false, bounds))
    assert.ok(!fitsSide(color, "warm", true, bounds))
  }
})

test("in-between colors go either way when scoring is lenient", () => {
  const between = TrickyColors.filter((color) => temperatureOf(color, bounds) === "between")
  assert.ok(between.length >= 3)
  for (const color of between) {
    assert.ok(fitsSide(color, "warm", true, bounds))
    assert.ok(fitsSide(color, "cool", true, bounds))
    assert.ok(fitsSide(color, nearestSide(color), false, bounds))
  }
  for (const color of TrickyColors) {
    assert.notEqual(temperatureOf(color, bounds), "neutral", color)
  }
})

test("a warm picture gets only warm crayons and a cool one only cool crayons", () => {
  const inks = Crayons.filter((item) => item.neon !== true).map((item) => item.ink)
  const warm = colorsOf(inks, "warm", bounds)
  const cool = colorsOf(inks, "cool", bounds)
  assert.ok(warm.length >= 6 && cool.length >= 6)
  assert.ok(warm.every((color) => !cool.includes(color)))
  assert.ok(!warm.includes(crayon("gray")) && !cool.includes(crayon("gray")))
})

const rules: WarmCoolRules = { ...AppConfig.warmAndCool, parts: { warm: 3, cool: 4 } }

const apply = (round: WarmCoolRound, fields: Partial<WarmCoolRound>): WarmCoolRound => ({ ...round, ...fields })

test("levels run from sorting to the two pictures", () => {
  assert.equal(nextWarmCoolLevel("basics"), "tricky")
  assert.equal(nextWarmCoolLevel("cool-picture"), undefined)
  assert.equal(nextWarmCoolLevel(null), undefined)
})

test("a basic round deals half warm and half cool items, the same for the same seed", () => {
  const items = dealItems("basics", 4, rules.roundSize)
  assert.equal(items.length, rules.roundSize)
  assert.equal(
    items.filter((item) => BasicWarmColors.some((color) => color === item.color)).length,
    rules.roundSize / 2
  )
  assert.deepEqual(dealItems("basics", 4, rules.roundSize), items)
  assert.equal(
    dealItems("tricky", 4, rules.roundSize).filter((item) => TrickyColors.some((color) => color === item.color)).length,
    6
  )
})

test("sorting every item onto its side finishes the round", () => {
  let round = startRound("basics", 9, rules)
  let finished = false
  for (const item of dealItems("basics", 9, rules.roundSize)) {
    const outcome = sortInto(round, item.id, nearestSide(item.color), rules)
    round = apply(round, outcome.fields)
    finished = outcome.finished
  }
  assert.equal(waitingItems(round, rules.roundSize).length, 0)
  assert.ok(isRoundFinished(round, rules))
  assert.ok(finished)
})

test("a wrong side counts a miss and shows the hint after enough misses", () => {
  const round = startRound("basics", 2, rules)
  const item = waitingItems(round, rules.roundSize)[0]
  assert.ok(item !== undefined)
  const wrong = nearestSide(item.color) === "warm" ? "cool" : "warm"
  const once = apply(round, sortInto(round, item.id, wrong, rules).fields)
  assert.equal(once.misses, 1)
  assert.equal(hintSide(once, rules), null)
  const twice = apply(once, sortInto(once, item.id, wrong, rules).fields)
  assert.deepEqual(hintSide(twice, rules), { item: item.id, side: nearestSide(item.color) })
})

test("painting every part of a picture finishes it with the picked crayon", () => {
  let round = startRound("cool-picture", 1, rules)
  assert.equal(round.crayon, crayonsFor("cool", rules.bounds)[0])
  assert.equal(round.fills.length, 4)
  let finished = false
  for (const index of [0, 1, 2, 3]) {
    const outcome = paintPart(round, index, rules)
    round = apply(round, outcome.fields)
    finished = outcome.finished
  }
  assert.ok(finished)
  assert.ok(round.fills.every((color) => color === round.crayon))
  assert.deepEqual(paintPart(round, 0, rules).fields, {})
})

test("black and gray are neither warm nor cool", () => {
  for (const id of ["black", "gray", "brown"]) {
    assert.equal(temperatureOf(crayon(id), bounds), "neutral", id)
  }
})

test("a wrong side remembers the item so the child can hear why", () => {
  const round = startRound("basics", 2, rules)
  const item = waitingItems(round, rules.roundSize)[0]
  assert.ok(item !== undefined)
  const wrong = nearestSide(item.color) === "warm" ? "cool" : "warm"
  const missed = apply(round, sortInto(round, item.id, wrong, rules).fields)
  assert.equal(missed.missed, item.id)
  assert.equal(missed.oops, 1)
  const fixed = apply(missed, sortInto(missed, item.id, nearestSide(item.color), rules).fields)
  assert.equal(fixed.missed, null)
})

test("a picture offers warm and cool crayons, and only the right ones paint", () => {
  const palette = paletteFor("warm", bounds, rules.pictureCrayons)
  assert.equal(palette.length, rules.pictureCrayons * 2)
  assert.equal(new Set(palette).size, palette.length)
  assert.equal(colorsOf(palette, "warm", bounds).length, rules.pictureCrayons)
  assert.equal(colorsOf(palette, "cool", bounds).length, rules.pictureCrayons)
  const round = startRound("warm-picture", 1, rules)
  const cool = crayon("blue")
  const refused = apply(round, pickCrayon(round, cool, rules).fields)
  assert.equal(refused.crayon, round.crayon)
  assert.equal(refused.missed, cool)
  const picked = apply(refused, pickCrayon(refused, crayon("orange"), rules).fields)
  assert.equal(picked.crayon, crayon("orange"))
  assert.equal(picked.missed, null)
})
