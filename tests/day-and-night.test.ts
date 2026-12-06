import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { DayNightInks, PartDefaults, PhaseCrayons } from "../src/constants/day-and-night.ts"
import {
  crayonOf,
  dayNightLevel,
  dayNightSvg,
  fitsPhase,
  isOpenPart,
  isPhaseDone,
  makeDayNight,
  paintPart
} from "../src/engine/day-and-night.ts"
import { toOklab } from "../src/engine/oklab.ts"

const levels = AppConfig.dayAndNight.levels.length

test("each phase offers its own crayons plus the level's decoys from the other phase", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 30; seed++) {
      const round = makeDayNight(level, seed)
      const spec = dayNightLevel(level)
      assert.equal(round.parts.length, spec.parts)
      for (const phase of ["day", "night"] as const) {
        const box = round.crayons[phase]
        assert.equal(box.length, spec.crayons + spec.decoys)
        assert.equal(new Set(box).size, box.length)
        assert.equal(box.filter((crayon) => !fitsPhase(phase, crayon)).length, spec.decoys)
      }
    }
  }
})

const lightness = (ids: ReadonlyArray<keyof typeof DayNightInks>) =>
  ids.reduce((sum, id) => sum + toOklab(DayNightInks[id]).l, 0) / ids.length

test("night crayons are darker than day crayons on average", () => {
  assert.ok(lightness(PhaseCrayons.night) < lightness(PhaseCrayons.day) - 0.15)
})

test("a phase is done once every open part is painted, and closed parts keep their own color", () => {
  const round = makeDayNight(1, 4)
  assert.equal(isOpenPart(round, "sky"), true)
  assert.equal(isOpenPart(round, "path"), false)
  assert.equal(crayonOf(round, "night", [], "path"), PartDefaults.night.path)
  assert.equal(crayonOf(round, "day", [], "sky"), null)
  const fills = round.parts.reduce((done, part) => paintPart(done, part, "sun"), paintPart([], "sky", "grass"))
  assert.equal(fills.length, round.parts.length)
  assert.equal(crayonOf(round, "day", fills, "sky"), "sun")
  assert.equal(isPhaseDone(round, fills), true)
  assert.equal(isPhaseDone(round, fills.slice(1)), false)
  assert.equal(crayonOf(round, "night", fills, "sky"), null)
})

test("the saved picture shows the day above the night in the colors the child picked", () => {
  const round = makeDayNight(1, 3)
  const day = round.parts.map((part) => ({ part, crayon: "sun" }))
  const night = round.parts.map((part) => ({ part, crayon: "plum" }))
  const svg = dayNightSvg(round, { day, night }, "#000000", 800)
  assert.ok(svg.startsWith("<svg"))
  assert.ok(svg.includes(`width="800"`))
  assert.ok(svg.includes(DayNightInks.sun))
  assert.ok(svg.includes(DayNightInks.plum))
  assert.ok(svg.includes("translate(0 210)"))
  const blank = dayNightSvg(round, { day: [], night: [] }, "#000000", 800)
  assert.ok(!blank.includes(DayNightInks.plum))
})
