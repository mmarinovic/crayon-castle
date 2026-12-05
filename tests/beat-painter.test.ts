import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  beatIndexAt,
  beatInBar,
  beatMoment,
  beatPhase,
  beatTime,
  growth,
  intervalOf,
  judgePhrase,
  judgeTap,
  nearestBeat,
  petalsFor,
  phraseFeedback,
  phraseOf,
  phraseResult,
  retime,
  startClock,
  tapWindow
} from "../src/engine/beat-painter.ts"
import { levelAt } from "../src/engine/staircase.ts"

test("a clock places beats one interval apart after the lead-in", () => {
  const clock = startClock(1000, 120, 500)
  assert.equal(intervalOf(120), 500)
  assert.equal(beatTime(clock, 0), 1500)
  assert.equal(beatTime(clock, 3), 3000)
  assert.equal(beatIndexAt(clock, 1499), -1)
  assert.equal(beatIndexAt(clock, 2100), 1)
  assert.ok(Math.abs(beatPhase(clock, 2250) - 0.5) < 1e-9)
})

test("taps are matched to the nearest beat with a signed offset", () => {
  const clock = startClock(0, 120, 0)
  const late = nearestBeat(clock, 1040)
  const early = nearestBeat(clock, 960)
  assert.equal(late.index, 2)
  assert.equal(early.index, 2)
  assert.ok(Math.abs(late.offset - 40) < 1e-6)
  assert.ok(Math.abs(early.offset + 40) < 1e-6)
})

test("a tempo change starts on the next beat and keeps beat numbers going", () => {
  const clock = startClock(0, 120, 0)
  const faster = retime(clock, 1200, 150)
  assert.equal(faster.first, 3)
  assert.equal(beatTime(faster, 3), 1500)
  assert.equal(beatTime(faster, 4), 1900)
  assert.equal(beatIndexAt(faster, 1950), 4)
})

test("taps inside the window bloom and the rest make dots", () => {
  assert.equal(judgeTap(100, 150, 0), "bloom")
  assert.equal(judgeTap(-160, 150, 0), "dot")
  assert.equal(judgeTap(180, 150, 40), "bloom")
  const level = { bpm: 120, window: 400 }
  assert.equal(tapWindow(level, 0.4), 200)
})

test("a phrase is steady when enough taps land on the beat", () => {
  const phrase = { bloomShare: 0.5, hitShare: 0.6 }
  assert.equal(judgePhrase({ blooms: 0, dots: 0 }, 8, phrase), "quiet")
  assert.equal(judgePhrase({ blooms: 5, dots: 2 }, 8, phrase), "steady")
  assert.equal(judgePhrase({ blooms: 3, dots: 0 }, 8, phrase), "wobbly")
  assert.equal(judgePhrase({ blooms: 4, dots: 6 }, 8, phrase), "wobbly")
})

test("levels, phrases and bars are counted from the count-in", () => {
  assert.equal(levelAt(AppConfig.beatPainter.levels, 0).bpm, AppConfig.beatPainter.levels[0].bpm)
  assert.equal(levelAt(AppConfig.beatPainter.levels, 99).bpm, AppConfig.beatPainter.levels.at(-1)?.bpm)
  assert.equal(phraseOf(2, 4, 8), -1)
  assert.equal(phraseOf(4, 4, 8), 0)
  assert.equal(phraseOf(12, 4, 8), 1)
  assert.equal(beatInBar(7, 4), 3)
  assert.equal(beatInBar(-1, 4), 3)
})

test("bloom shapes grow and keep their petal count per beat", () => {
  assert.equal(petalsFor(0, 10, false).length, 5)
  assert.equal(petalsFor(3, 10, false).length, 8)
  assert.ok((petalsFor(0, 10, true)[0]?.length ?? 0) > (petalsFor(0, 10, false)[0]?.length ?? 0))
  assert.ok(Math.abs(growth(0, 100)) < 1e-9)
  assert.ok(Math.abs(growth(100, 100) - 1) < 1e-9)
  assert.ok(growth(70, 100) > 1)
})

test("the level ladder climbs exactly as many levels as there are", () => {
  assert.equal(AppConfig.beatPainter.ladder.maxLevel, AppConfig.beatPainter.levels.length)
})

test("beats are sorted into count-in, the first beat, phrase ends and the rest", () => {
  assert.equal(beatMoment(3, 4, 8), "countIn")
  assert.equal(beatMoment(4, 4, 8), "first")
  assert.equal(beatMoment(9, 4, 8), "inPhrase")
  assert.equal(beatMoment(12, 4, 8), "phraseEnd")
  assert.equal(beatMoment(20, 4, 8), "phraseEnd")
})

test("a steady phrase counts as clean and a wobbly one as a struggle", () => {
  assert.equal(phraseResult("steady"), "clean")
  assert.equal(phraseResult("wobbly"), "struggled")
  assert.equal(phraseResult("quiet"), "okay")
})

test("feedback names the phrase unless the tempo changed", () => {
  assert.equal(phraseFeedback("wobbly", "stay", 92, 92), "wobbly")
  assert.equal(phraseFeedback("steady", "up", 92, 100), "faster")
  assert.equal(phraseFeedback("steady", "up", 108, 84), "slower")
  assert.equal(phraseFeedback("wobbly", "down", 100, 92), "slower")
})
