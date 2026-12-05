import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { levelMark } from "../src/domain/progress.ts"
import { ageStartLevel } from "../src/engine/level-session.ts"
import { oklabDistance, toOklab } from "../src/engine/oklab.ts"
import {
  illusionStrength,
  inGamut,
  isVanished,
  kindFor,
  kindsAt,
  makeCraftRound,
  makeLampRound,
  makeSpotRound,
  makeTwinsRound,
  makeVanishRound,
  underLight,
  vanishColor,
  vanishGap,
  WarmLamp,
  CoolLamp,
  bestFrameFor,
  craftOutcome,
  makeShadeRound,
  paintFrame,
  roundKindOf,
  roundSeed,
  spotOutcome,
  startDial,
  vanishOutcome,
  waitsForNext
} from "../src/engine/sneaky-shades.ts"

const config = AppConfig.sneakyShades
const rules = config.ladder
const from = { twins: config.twinsFrom, lamp: config.lampFrom, craft: config.craftFrom }

test("age bands and saved progress pick where the game starts", () => {
  assert.equal(ageStartLevel("3-4", [], rules), 1)
  assert.equal(ageStartLevel("5-6", [], rules), 4)
  assert.equal(ageStartLevel("7-8", [], rules), 7)
  assert.equal(ageStartLevel("5-6", [levelMark(7)], rules), 6)
  assert.equal(ageStartLevel("3-4", [levelMark(12)], rules), 4)
})

test("odd-one-out steps shrink in OKLab as the level climbs", () => {
  let previous = Number.POSITIVE_INFINITY
  for (let level = rules.minLevel; level <= rules.maxLevel; level++) {
    const deltas: Array<number> = []
    for (let seed = 1; seed <= 30; seed++) {
      const round = makeSpotRound(seed * 7919 + level, level, { deltas: config.spotDelta, tiles: config.spotTiles })
      assert.ok(round.oddIndex >= 0 && round.oddIndex < round.tiles)
      assert.notEqual(round.base, round.odd)
      const distance = oklabDistance(round.base, round.odd)
      assert.ok(Math.abs(distance - round.delta) < 0.008, `level ${level}: ${distance} vs ${round.delta}`)
      deltas.push(distance)
    }
    const mean = deltas.reduce((sum, value) => sum + value, 0) / deltas.length
    assert.ok(mean < previous, `level ${level} should be finer`)
    previous = mean
  }
})

test("young levels only change lightness", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const round = makeSpotRound(seed, 2, { deltas: config.spotDelta, tiles: config.spotTiles })
    assert.equal(round.direction, "light")
    const one = toOklab(round.base)
    const two = toOklab(round.odd)
    assert.ok(Math.abs(one.l - two.l) > Math.hypot(one.a - two.a, one.b - two.b))
  }
})

test("the vanishing shape melts only near the backdrop", () => {
  for (let level = rules.minLevel; level <= rules.maxLevel; level++) {
    const round = makeVanishRound(level * 31, level, { tolerances: config.vanishTolerance, span: config.vanishSpan })
    assert.equal(vanishColor(round, round.target), round.backdrop)
    assert.ok(isVanished(round, round.target))
    assert.ok(!isVanished(round, round.start), `level ${level} must start visible`)
    assert.ok(vanishGap(round, round.start) > round.tolerance * 1.5)
  }
})

test("twins are either the same or shifted against the illusion", () => {
  let sames = 0
  for (let seed = 1; seed <= 40; seed++) {
    const round = makeTwinsRound(seed, 6, { deltas: config.twinsDelta, from: config.twinsFrom })
    if (round.same) {
      sames += 1
      assert.equal(round.centers[0], round.centers[1])
    } else {
      const [onLight, onDark] =
        toOklab(round.frames[0]).l > toOklab(round.frames[1]).l ? ([0, 1] as const) : ([1, 0] as const)
      assert.ok(toOklab(round.centers[onLight]).l > toOklab(round.centers[onDark]).l)
    }
  }
  assert.ok(sames > 5 && sames < 35)
})

test("under the lamps the lure looks like the sunny tile, the true paint does not", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const round = makeLampRound(seed, 11, { choices: config.lampChoices, from: config.lampFrom })
    assert.equal(round.choices[round.answer], round.paint)
    assert.notEqual(round.answer, round.lure)
    const sunny = underLight(round.paint, WarmLamp)
    const lure = round.choices[round.lure] ?? round.paint
    assert.ok(
      oklabDistance(underLight(lure, CoolLamp), sunny) < oklabDistance(underLight(round.paint, CoolLamp), sunny)
    )
  }
  assert.equal(makeLampRound(1, 7, { choices: config.lampChoices, from: config.lampFrom }).choices.length, 2)
  assert.equal(makeLampRound(1, 12, { choices: config.lampChoices, from: config.lampFrom }).choices.length, 4)
})

test("contrasting frames make a stronger illusion", () => {
  const round = makeCraftRound(4, 10, { goals: config.craftGoal, from: config.craftFrom })
  const pull = config.contrastPull
  assert.ok(illusionStrength(round.center, "#ffffff", "#1d1b26", pull) > round.goal)
  assert.ok(illusionStrength(round.center, "#ffffff", "#ffffff", pull) < 0.001)
  const best = bestFrameFor(round.palette, round.center, "#ffffff", pull)
  assert.ok(illusionStrength(round.center, best, "#ffffff", pull) >= round.goal)
})

test("tricks unlock with the level and every kind shows up in a block of rounds", () => {
  assert.deepEqual(kindsAt(1, from), ["spot", "vanish"])
  assert.deepEqual(kindsAt(config.lampFrom, from), ["spot", "vanish", "twins", "lamp"])
  assert.equal(kindsAt(12, from).length, 5)
  const kinds = kindsAt(12, from)
  const block = kinds.map((_, round) => kindFor(kinds, round, 99))
  assert.deepEqual([...block].sort(), [...kinds].sort())
})

test("generated colors stay inside the screen's colors", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const spot = makeSpotRound(seed, 9, { deltas: config.spotDelta, tiles: config.spotTiles })
    assert.ok(inGamut(toOklab(spot.base)) && /^#[0-9a-f]{6}$/.test(spot.odd))
  }
})

test("a mixed session picks kinds unlocked at the level, a single trick always plays itself", () => {
  for (let round = 0; round < 12; round++) {
    assert.ok(kindsAt(1, from).includes(roundKindOf("mix", 1, round, 99, config)))
    assert.equal(roundKindOf("lamp", 1, round, 99, config), "lamp")
  }
  assert.equal(roundKindOf("mix", 1, 3, 99, config), kindFor(kindsAt(1, from), 3, 99))
})

test("each round gets its own seed and builds the round its kind asks for", () => {
  assert.notEqual(roundSeed(5, 0, config), roundSeed(5, 1, config))
  assert.equal(roundSeed(5, 2, config), (5 + 2 * config.roundSeedStep) >>> 0)
  for (const kind of ["spot", "vanish", "twins", "lamp", "craft"] as const) {
    assert.equal(makeShadeRound(kind, 7, 10, config).kind, kind)
  }
  const vanish = makeShadeRound("vanish", 7, 3, config)
  assert.equal(startDial(vanish), vanish.kind === "vanish" ? vanish.round.start : -1)
  assert.equal(startDial(makeShadeRound("spot", 7, 3, config)), 0.5)
})

test("only twins, lamp and craft rounds wait for the next button", () => {
  assert.deepEqual((["spot", "vanish", "twins", "lamp", "craft"] as const).filter(waitsForNext), [
    "twins",
    "lamp",
    "craft"
  ])
})

test("painting a frame colors the picked side and keeps the other", () => {
  assert.deepEqual(paintFrame(["#111111", "#222222"], 0, "#ff0000", "#ffffff"), ["#ff0000", "#222222"])
  assert.deepEqual(paintFrame(["#111111"], 1, "#ff0000", "#ffffff"), ["#111111", "#ff0000"])
  assert.deepEqual(paintFrame([], 1, "#ff0000", "#ffffff"), ["#ffffff", "#ff0000"])
})

test("clean rounds count as wins, hints and extra tries do not", () => {
  assert.equal(spotOutcome(0, false), "success")
  assert.equal(spotOutcome(1, false), "struggle")
  assert.equal(spotOutcome(0, true), "struggle")
  assert.equal(vanishOutcome(config.vanishCleanTries, false, config.vanishCleanTries), "success")
  assert.equal(vanishOutcome(config.vanishCleanTries + 1, false, config.vanishCleanTries), "struggle")
  assert.equal(craftOutcome(config.craftCleanTries, false, config.craftCleanTries), "success")
  assert.equal(craftOutcome(config.craftCleanTries, true, config.craftCleanTries), "neutral")
  assert.equal(craftOutcome(config.craftCleanTries + 1, false, config.craftCleanTries), "neutral")
})
