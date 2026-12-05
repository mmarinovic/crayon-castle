import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { MatchRounds, ShadeHues, ShadePaintColors, shadeHueColor } from "../src/constants/light-and-dark.ts"
import {
  addShadeDrop,
  dropCount,
  fillsShelf,
  firstOpenCount,
  firstOpenRound,
  fitsRung,
  isModeDone,
  matchFeeling,
  nextJarCount,
  nextOpenRung,
  placeJar,
  seededPick,
  shadeProgressId,
  trayOrder,
  isLightToDark,
  ladder,
  lightness,
  nextShadeDrop,
  NoShadeDrops,
  paintJar,
  pour,
  shade,
  sortLightToDark,
  tint
} from "../src/engine/light-and-dark.ts"
import { fromOklab, oklabDistance, toOklab } from "../src/engine/oklab.ts"

const paints = { ...ShadePaintColors, baseParts: AppConfig.lightAndDark.baseParts }
const config = AppConfig.lightAndDark

test("colors survive a trip through OKLab", () => {
  for (const hex of ["#e53935", "#1e88e5", "#ffffff", "#26262e", "#fdd835"]) {
    assert.equal(fromOklab(toOklab(hex)), hex)
  }
  assert.ok(Math.abs(lightness("#ffffff") - 1) < 0.001)
  assert.ok(lightness("#000000") < 0.001)
})

test("white makes a tint and black makes a shade", () => {
  for (const { color } of ShadeHues) {
    assert.ok(lightness(tint(color, 0.4, paints)) > lightness(color))
    assert.ok(lightness(shade(color, 0.4, paints)) < lightness(color))
    assert.ok(lightness(paintJar(color, { white: 2, black: 0 }, paints)) > lightness(color))
    assert.ok(lightness(paintJar(color, { white: 0, black: 2 }, paints)) < lightness(color))
  }
  const red = shadeHueColor("red")
  assert.ok(
    lightness(paintJar(red, { white: 3, black: 0 }, paints)) > lightness(paintJar(red, { white: 1, black: 0 }, paints))
  )
  assert.equal(paintJar(red, NoShadeDrops, paints), red.toLowerCase())
})

test("drops stop at the limit", () => {
  let drops = NoShadeDrops
  for (let index = 0; index < 20; index++) {
    drops = addShadeDrop(drops, index % 2 === 0 ? "white" : "black", config.maxDrops)
  }
  assert.equal(drops.white + drops.black, config.maxDrops)
})

test("a ladder goes evenly from light to dark", () => {
  for (const { color } of ShadeHues) {
    for (const count of config.orderCounts) {
      const rungs = ladder(color, count, config.range, paints)
      assert.equal(rungs.length, count)
      assert.ok(isLightToDark(rungs))
      const steps = rungs.slice(1).map((rung, index) => lightness(rungs[index]!) - lightness(rung))
      for (const step of steps) {
        assert.ok(step > 0.08, `${color} ${count} step ${step}`)
      }
    }
  }
})

test("ordering checks find the right rung for every jar", () => {
  const rungs = ladder(shadeHueColor("blue"), 5, config.range, paints)
  const shuffled = [rungs[3]!, rungs[0]!, rungs[4]!, rungs[1]!, rungs[2]!]
  assert.ok(!isLightToDark(shuffled))
  assert.deepEqual(sortLightToDark(shuffled), rungs)
  rungs.forEach((rung, index) => assert.ok(fitsRung(shuffled, rung, index)))
  assert.ok(!fitsRung(shuffled, rungs[0]!, 4))
})

test("pouring keeps the jars sorted and skips the same color twice", () => {
  const red = shadeHueColor("red")
  const light = paintJar(red, { white: 3, black: 0 }, paints)
  const dark = paintJar(red, { white: 0, black: 2 }, paints)
  let jars = pour([], dark, config.pourLimit, config.sameDistance)
  jars = pour(jars, light, config.pourLimit, config.sameDistance)
  jars = pour(jars, red, config.pourLimit, config.sameDistance)
  jars = pour(jars, red, config.pourLimit, config.sameDistance)
  assert.deepEqual(jars, [light, red, dark])
})

test("the hint leads to every swatch in the match rounds", () => {
  for (const round of MatchRounds) {
    const base = shadeHueColor(round.hue)
    const target = paintJar(base, round, paints)
    let drops = NoShadeDrops
    for (
      let step = 0;
      step < 10 && oklabDistance(paintJar(base, drops, paints), target) >= config.matchDistance;
      step++
    ) {
      const next = nextShadeDrop(drops, base, target, paints, config.maxDrops)
      assert.notEqual(next, "empty")
      drops = addShadeDrop(drops, next === "empty" ? "white" : next, config.maxDrops)
    }
    assert.deepEqual(drops, { white: round.white, black: round.black })
  }
})

test("the hint says to empty the jar when it has too much", () => {
  const base = shadeHueColor("green")
  const target = paintJar(base, { white: 1, black: 0 }, paints)
  assert.equal(nextShadeDrop({ white: 0, black: 2 }, base, target, paints, config.maxDrops), "empty")
})

test("neighbouring drop counts don't count as a match", () => {
  for (const round of MatchRounds) {
    const base = shadeHueColor(round.hue)
    const target = paintJar(base, round, paints)
    const near = paintJar(base, { white: round.white + 1, black: round.black }, paints)
    assert.ok(oklabDistance(near, target) >= config.matchDistance)
  }
})

test("a jar lands only on its own rung and the last one finishes the line", () => {
  const rungs = ladder(shadeHueColor("blue"), 3, config.range, paints)
  assert.equal(placeJar(rungs, [], 0, 0), "placed")
  assert.equal(placeJar(rungs, [], 0, 2), "wrong")
  assert.equal(placeJar(rungs, [0], 0, 0), "ignored")
  assert.equal(placeJar(rungs, [], 7, 0), "wrong")
  assert.equal(placeJar(rungs, [0, 1], 2, 2), "finished")
})

test("the tray holds every jar once and the hint points at the first open rung", () => {
  const tray = trayOrder(5, 42)
  assert.deepEqual(
    [...tray].sort((a, b) => a - b),
    [0, 1, 2, 3, 4]
  )
  assert.deepEqual(trayOrder(5, 42), tray)
  assert.equal(nextOpenRung(4, [0, 2]), 1)
  assert.equal(nextOpenRung(2, [0, 1]), null)
  assert.ok(seededPick(["a", "b", "c"], 9) !== undefined)
  assert.equal(seededPick([], 9), undefined)
})

test("the match feeling turns close before it is solved", () => {
  const rules = { matchDistance: 0.01, closeDistance: 0.05 }
  assert.equal(matchFeeling({ white: 1, black: 0 }, 0.005, rules), "solved")
  assert.equal(matchFeeling({ white: 1, black: 0 }, 0.03, rules), "close")
  assert.equal(matchFeeling(NoShadeDrops, 0.03, rules), "far")
  assert.equal(matchFeeling({ white: 0, black: 2 }, 0.2, rules), "far")
  assert.equal(dropCount({ white: 2, black: 3 }), 5)
})

test("the shelf fills once when it reaches the goal", () => {
  assert.equal(fillsShelf(4, 5, 5), true)
  assert.equal(fillsShelf(5, 6, 5), false)
  assert.equal(fillsShelf(3, 4, 5), false)
})

test("progress ids, finished modes and the next open level", () => {
  const counts = [3, 4, 5] as const
  assert.equal(shadeProgressId("make", 3, 0), "make")
  assert.equal(shadeProgressId("order", 4, 0), "order-4")
  assert.equal(shadeProgressId("match", 3, 2), "match-2")
  assert.equal(isModeDone("make", ["make"], counts, 2), true)
  assert.equal(isModeDone("order", ["order-3", "order-4"], counts, 2), false)
  assert.equal(isModeDone("order", ["order-3", "order-4", "order-5"], counts, 2), true)
  assert.equal(isModeDone("match", ["match-0", "match-1"], counts, 2), true)
  assert.equal(firstOpenCount(counts, ["order-3"]), 4)
  assert.equal(firstOpenCount(counts, ["order-3", "order-4", "order-5"]), 3)
  assert.equal(firstOpenRound(3, ["match-0"]), 1)
  assert.equal(firstOpenRound(2, ["match-0", "match-1"]), 0)
  assert.equal(nextJarCount(counts, 4), 5)
  assert.equal(nextJarCount(counts, 5), undefined)
})
