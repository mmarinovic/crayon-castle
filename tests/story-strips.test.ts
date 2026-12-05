import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { Stories, StoryInfos } from "../src/constants/story-strips.ts"
import {
  blankSlot,
  emptySlots,
  helpSlot,
  isOrdered,
  levelForStory,
  missingFor,
  nextOpenSlot,
  pickStory,
  placeCard,
  placePanel,
  roundResult,
  sceneMarkup,
  slotCount,
  storiesFor,
  stripGrid,
  stripShape,
  trayFor
} from "../src/engine/story-strips.ts"
import { seededRandom } from "../src/engine/random.ts"

const levels = AppConfig.storyStrips.levels
const rules = { cleanMisses: 1, struggleMisses: 3 }

test("there are at least eight stories and every level has one", () => {
  assert.ok(Stories.length >= 8)
  for (const level of levels) {
    assert.ok(storiesFor(StoryInfos, level).every((story) => story.panels === level.panels))
  }
  assert.ok(StoryInfos.some((story) => story.kind === "feelings"))
  assert.ok(StoryInfos.some((story) => story.kind === "cause"))
})

test("the drawn picture comes after the story or fills a gap in the middle", () => {
  assert.equal(slotCount(3, "next"), 4)
  assert.equal(blankSlot(3, "next"), 3)
  assert.equal(slotCount(5, "middle"), 5)
  assert.equal(blankSlot(5, "middle"), 2)
})

test("the tray is shuffled, never already in order, and leaves out the missing picture", () => {
  for (let seed = 1; seed < 40; seed++) {
    const tray = trayFor(4, "next", seededRandom(seed))
    assert.deepEqual(
      [...tray].sort((a, b) => a - b),
      [0, 1, 2, 3]
    )
    assert.notDeepEqual(tray, [0, 1, 2, 3])
    const middle = trayFor(5, "middle", seededRandom(seed))
    assert.deepEqual(
      [...middle].sort((a, b) => a - b),
      [0, 1, 3, 4]
    )
  }
})

test("a picture only fits its own place", () => {
  const start = emptySlots(3, "next")
  assert.equal(placePanel(start, 1, 0), null)
  const placed = placePanel(start, 0, 0)
  assert.deepEqual(placed, [0, null, null, null])
  assert.equal(placed === null ? null : placePanel(placed, 0, 0), null)
  assert.equal(nextOpenSlot(start, 3), 0)
})

test("the story is in order when every place but the drawn one is filled", () => {
  assert.equal(isOrdered([0, 1, 2, null], 3), true)
  assert.equal(isOrdered([0, null, 2, null], 3), false)
  assert.equal(isOrdered([0, 1, null, 3, 4], 2), true)
  assert.equal(nextOpenSlot([0, null, null, 3, null], 2), 1)
})

test("rounds are smooth, okay or a struggle", () => {
  assert.equal(roundResult(0, 0, rules), "clean")
  assert.equal(roundResult(1, 0, rules), "clean")
  assert.equal(roundResult(1, 1, rules), "okay")
  assert.equal(roundResult(2, 0, rules), "okay")
  assert.equal(roundResult(3, 0, rules), "struggled")
})

test("picking a story prefers ones not seen yet and matches the level", () => {
  const level = levels[3]
  assert.ok(level !== undefined)
  const first = pickStory(StoryInfos, level, [], seededRandom(1))
  const pool = storiesFor(StoryInfos, level).map((story) => story.id)
  assert.ok(pool.includes(first))
  const second = pickStory(StoryInfos, level, [first], seededRandom(1))
  assert.notEqual(second, first)
})

test("choosing a story moves to a level that has its length", () => {
  const kite = StoryInfos.find((story) => story.id === "kite")
  assert.ok(kite !== undefined)
  assert.equal(levels[levelForStory(levels, kite, 1) - 1]?.panels, 5)
  const snow = StoryInfos.find((story) => story.id === "snowman")
  assert.ok(snow !== undefined)
  assert.equal(levelForStory(levels, snow, 1), 1)
})

test("story strips fit a tidy grid", () => {
  assert.deepEqual(stripGrid(4), { cols: 2, rows: 2 })
  assert.deepEqual(stripGrid(5), { cols: 3, rows: 2 })
  assert.deepEqual(stripGrid(3), { cols: 3, rows: 1 })
})

test("scenes turn into standalone svg markup", () => {
  const markup = sceneMarkup([{ kind: "circle", cx: 10, cy: 10, r: 5, fill: "#fff" }], "#000", 100)
  assert.ok(markup.startsWith("<svg"))
  assert.ok(markup.includes('<circle cx="10" cy="10" r="5" fill="#fff" stroke="#000"'))
})

test("the level ladder climbs exactly as many levels as there are", () => {
  assert.equal(AppConfig.storyStrips.ladder.maxLevel, AppConfig.storyStrips.levels.length)
})

test("a story longer or shorter than the level asks for the next picture", () => {
  const middle = { panels: 5, missing: "middle" as const, kinds: [] }
  assert.equal(missingFor(middle, 5), "middle")
  assert.equal(missingFor(middle, 4), "next")
  assert.deepEqual(stripShape(middle, 5), { missing: "middle", blank: 2, slots: 5 })
  assert.deepEqual(stripShape(middle, 3), { missing: "next", blank: 3, slots: 4 })
})

test("help points at the first open slot only when help is on", () => {
  assert.equal(helpSlot([null, null, null, null], 3, true), 0)
  assert.equal(helpSlot([0, null, null, null], 3, true), 1)
  assert.equal(helpSlot([0, null, null, null], 3, false), null)
})

test("placing a card in the wrong slot counts a miss and turns hints on after enough misses", () => {
  const state = { placed: [null, null, null, null], tray: [2, 0, 1], misses: 1, hinted: false }
  assert.deepEqual(placeCard(state, 2, 0, 3, 3), { _tag: "Missed", misses: 2, hinted: false })
  assert.deepEqual(placeCard(state, 2, 0, 3, 2), { _tag: "Missed", misses: 2, hinted: true })
})

test("placing a card in its slot takes it off the tray and finishes the strip with the last card", () => {
  const first = placeCard({ placed: [null, null, null, null], tray: [2, 0, 1], misses: 2, hinted: true }, 0, 0, 3, 2)
  assert.deepEqual(first, { _tag: "Placed", placed: [0, null, null, null], tray: [2, 1], done: false, hinted: true })
  const last = placeCard({ placed: [0, 1, null, null], tray: [2], misses: 2, hinted: true }, 2, 2, 3, 2)
  assert.deepEqual(last, { _tag: "Placed", placed: [0, 1, 2, null], tray: [], done: true, hinted: false })
  const calm = placeCard({ placed: [null, null, null, null], tray: [0, 1, 2], misses: 1, hinted: true }, 1, 1, 3, 2)
  assert.equal(calm._tag === "Placed" && calm.hinted, false)
})
