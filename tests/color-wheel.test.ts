import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { PaintCorners } from "../src/constants/palette.ts"
import { hexToRgb } from "../src/engine/color.ts"
import {
  complementOf,
  dropPaint,
  isFinished,
  mixedOf,
  nextFriend,
  nextLevel,
  nextTarget,
  startRound,
  tapBowl,
  tapSlot,
  trayOf,
  wheelFull,
  filledAtStart,
  FriendRounds,
  mixPrimaries,
  neighboursOf,
  parentsOf,
  slotOf,
  slotsOfRing,
  targetsOf,
  wedgeCenter,
  wedgePath,
  wheelColor,
  WheelColorIds,
  WheelLevels
} from "../src/engine/color-wheel.ts"
import type { WheelLevel, WheelRound } from "../src/engine/color-wheel.ts"

test("the wheel has three primaries, three secondaries and six tertiaries", () => {
  assert.deepEqual(slotsOfRing("primary"), ["red", "yellow", "blue"])
  assert.deepEqual(slotsOfRing("secondary"), ["orange", "green", "purple"])
  assert.equal(slotsOfRing("tertiary").length, 6)
})

test("two different primaries mix into the secondary between them", () => {
  assert.equal(mixPrimaries("red", "yellow"), "orange")
  assert.equal(mixPrimaries("yellow", "red"), "orange")
  assert.equal(mixPrimaries("blue", "yellow"), "green")
  assert.equal(mixPrimaries("red", "blue"), "purple")
  assert.equal(mixPrimaries("red", "red"), null)
  for (const secondary of slotsOfRing("secondary")) {
    const parents = parentsOf(secondary)
    assert.ok(parents)
    const [left, right] = neighboursOf(secondary)
    const around = [neighboursOf(left)[0], neighboursOf(right)[1]].sort()
    assert.deepEqual(around, [...parents].sort())
  }
})

test("every color's best friend sits across the wheel and points back", () => {
  for (const id of WheelColorIds) {
    const friend = complementOf(id)
    assert.notEqual(friend, id)
    assert.equal(complementOf(friend), id)
    assert.equal(Math.abs(slotOf(id).index - slotOf(friend).index), 6)
  }
  assert.equal(complementOf("red"), "green")
  assert.equal(complementOf("blue"), "orange")
  assert.equal(complementOf("yellow"), "purple")
  assert.equal(new Set(FriendRounds.map((id) => [id, complementOf(id)].sort().join())).size, FriendRounds.length)
})

test("wheel colors come from mixing paint and are all different", () => {
  const colors = WheelColorIds.map((id) => wheelColor(id, PaintCorners))
  assert.equal(new Set(colors).size, colors.length)
  assert.equal(wheelColor("red", PaintCorners), PaintCorners.red.toLowerCase())
  const { r, g, b } = hexToRgb(wheelColor("green", PaintCorners))
  assert.ok(g > r && g > b)
})

test("each level fills new slots and ends with the whole wheel", () => {
  const seen = new Set<string>()
  for (const level of WheelLevels) {
    for (const id of filledAtStart(level)) {
      assert.ok(seen.has(id) || level === "friends")
    }
    for (const id of targetsOf(level)) {
      assert.ok(!seen.has(id))
      seen.add(id)
    }
  }
  assert.equal(seen.size, WheelColorIds.length)
  assert.equal(filledAtStart("friends").length, WheelColorIds.length)
})

test("wedges are closed shapes around the center", () => {
  const geometry = AppConfig.colorWheel.geometry
  const path = wedgePath(0, geometry)
  assert.match(path, /^M[\d.]+ [\d.]+ A.* Z$/)
  const top = wedgeCenter(0, geometry)
  assert.equal(top.x, geometry.center)
  assert.ok(top.y < geometry.center)
  const across = wedgeCenter(6, geometry)
  assert.ok(across.y > geometry.center)
})

const roundAt = (level: WheelLevel, seed = 1): WheelRound => ({ ...startRound(level, seed), wiggles: 0, sparkleKey: 0 })

const apply = (round: WheelRound, fields: Partial<WheelRound>): WheelRound => ({ ...round, ...fields })

test("levels run in order and end after friends", () => {
  assert.equal(nextLevel(null), "primaries")
  assert.equal(nextLevel("primaries"), "secondaries")
  assert.equal(nextLevel("friends"), undefined)
})

test("the tray shuffles a level's targets by seed and offers primaries for mixing", () => {
  assert.deepEqual([...trayOf(roundAt("primaries", 3))].sort(), [...targetsOf("primaries")].sort())
  assert.deepEqual(trayOf(roundAt("secondaries")), ["red", "yellow", "blue"])
  assert.deepEqual(trayOf(roundAt("friends")), [])
})

test("placing every target in its own slot finishes the level with a fanfare", () => {
  let round = roundAt("primaries")
  const targets = targetsOf("primaries")
  let last = dropPaint(round, targets[0] ?? "red", targets[0] ?? "red", 3)
  for (const id of targets) {
    last = dropPaint(round, id, id, 3)
    round = apply(round, last.fields)
  }
  assert.ok(isFinished(round))
  assert.equal(last.finished, true)
  assert.equal(last.cue, "fanfare")
})

test("a wrong slot wiggles and shows a hint after enough misses", () => {
  const round = roundAt("primaries")
  const [first, second] = targetsOf("primaries")
  const miss = dropPaint(round, first ?? "red", second ?? "blue", 2)
  assert.equal(miss.fields.wrong, second)
  assert.equal(miss.fields.hint, false)
  const again = dropPaint(apply(round, miss.fields), first ?? "red", second ?? "blue", 2)
  assert.equal(again.fields.hint, true)
})

test("two primaries in the bowl mix a secondary, the same one twice does not", () => {
  const round = roundAt("secondaries")
  const one = apply(round, dropPaint(round, "red", "bowl", 3).fields)
  assert.deepEqual(one.bowl, ["red"])
  assert.equal(dropPaint(one, "red", "bowl", 3).fields.notice, "same")
  const two = apply(one, dropPaint(one, "yellow", "bowl", 3).fields)
  assert.equal(mixedOf(two.bowl), "orange")
  assert.equal(two.notice, "made")
  assert.equal(nextTarget(two), "orange")
  assert.equal(tapBowl({ ...two, selected: "blue" }, 3).fields.selected, null)
})

test("tapping a slot places the picked paint", () => {
  const round = roundAt("primaries")
  const [first] = targetsOf("primaries")
  const placed = tapSlot({ ...round, selected: first ?? "red" }, first ?? "red", 3)
  assert.ok(placed.fields.placed?.includes(first ?? "red"))
  assert.deepEqual(tapSlot(round, first ?? "red", 3).fields, {})
})

test("finding each color's friend moves on until every friend is found", () => {
  let round = roundAt("friends")
  assert.ok(wheelFull(round))
  for (const asked of FriendRounds) {
    const found = tapSlot(round, complementOf(asked), 3)
    assert.equal(found.waitForFriends, true)
    round = apply(round, found.fields)
    const next = nextFriend(round)
    round = apply(round, next.fields)
  }
  assert.ok(isFinished(round))
})
