import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  castleCell,
  castleOf,
  destination,
  dockSides,
  guideSquare,
  hopsLeft,
  isHuman,
  judgeTap,
  landingAt,
  nextTurn,
  paintRoad,
  rollDice,
  roadCells,
  spinAngle,
  sumOf,
  winnerOf
} from "../src/engine/rainbow-road.ts"
import type { RoadLevel } from "../src/engine/rainbow-road.ts"
import { seededRandom } from "../src/engine/random.ts"

const level: RoadLevel = {
  squares: 20,
  dice: 2,
  faces: 6,
  face: "numerals",
  pots: [{ square: 5, pigment: "yellow" }],
  jumps: [8],
  jumpBy: 10
}

test("every configured level is a numbered road the castle sits after", () => {
  for (const config of AppConfig.rainbowRoad.levels) {
    assert.ok(config.squares >= 10)
    assert.equal(castleOf(config), config.squares + 1)
    for (const pot of config.pots) {
      assert.ok(pot.square >= 1 && pot.square <= config.squares)
      assert.ok(!config.jumps.some((jump) => jump === pot.square))
    }
  }
})

test("dice rolls stay within the faces and add up", () => {
  const random = seededRandom(7)
  for (let index = 0; index < 200; index++) {
    const roll = rollDice(level, random)
    assert.equal(roll.length, 2)
    for (const value of roll) {
      assert.ok(value >= 1 && value <= 6)
    }
    assert.equal(sumOf(roll), (roll[0] ?? 0) + (roll[1] ?? 0))
  }
})

test("a move never passes the castle", () => {
  assert.equal(destination(3, 2, 10), 5)
  assert.equal(destination(9, 6, 10), 11)
  assert.equal(destination(0, 0, 10), 0)
})

test("a tap on the next square hops and a tap on the target jumps", () => {
  assert.equal(judgeTap(3, 6, 4), "hop")
  assert.equal(judgeTap(3, 6, 6), "jump")
  assert.equal(judgeTap(3, 6, 5), "miss")
  assert.equal(judgeTap(3, 6, 3), "miss")
  assert.equal(judgeTap(6, 6, 7), "miss")
  assert.equal(judgeTap(3, 4, 4), "hop")
})

test("landing finds paint pots and tens jumps", () => {
  assert.deepEqual(landingAt(level, 5), { kind: "pot", pigment: "yellow" })
  assert.deepEqual(landingAt(level, 8), { kind: "jump", to: 18 })
  assert.deepEqual(landingAt(level, 6), { kind: "none" })
  assert.deepEqual(landingAt(level, 21), { kind: "none" })
})

test("the road snakes in lines of ten and keeps every number in order", () => {
  const cells = roadCells(20, 10)
  assert.equal(cells.length, 20)
  assert.deepEqual(cells[0], { square: 1, line: 0, slot: 0 })
  assert.deepEqual(cells[9], { square: 10, line: 0, slot: 9 })
  assert.deepEqual(cells[10], { square: 11, line: 1, slot: 9 })
  assert.deepEqual(cells[19], { square: 20, line: 1, slot: 0 })
  for (let index = 1; index < cells.length; index++) {
    const before = cells[index - 1]
    const here = cells[index]
    assert.ok(before !== undefined && here !== undefined)
    assert.equal(Math.abs(before.slot - here.slot) + Math.abs(before.line - here.line), 1)
  }
  assert.deepEqual(castleCell(10, 10), { square: 11, line: 0, slot: 10 })
  assert.deepEqual(castleCell(20, 10), { square: 21, line: 1, slot: -1 })
})

test("hopping paints the squares passed", () => {
  assert.deepEqual(paintRoad([null, null, null, null], 1, 3, "#f00"), [null, "#f00", "#f00", null])
})

test("the spinner stops with the rolled sector under the pointer", () => {
  for (const faces of [2, 3]) {
    for (let value = 1; value <= faces; value++) {
      const angle = spinAngle(100, value, faces, 3)
      assert.ok(angle > 100 + 3 * 360)
      const sector = 360 / faces
      const top = (((360 - (angle % 360)) % 360) + 360) % 360
      assert.equal(Math.floor(top / sector) + 1, value)
    }
  }
})

test("the first player at the castle wins and turns go around", () => {
  assert.equal(winnerOf([4, 11], 10), 1)
  assert.equal(winnerOf([4, 9], 10), null)
  assert.equal(nextTurn(0, 2), 1)
  assert.equal(nextTurn(1, 2), 0)
})

test("the knight is the only player who is not a person", () => {
  assert.equal(isHuman("duo", 0), true)
  assert.equal(isHuman("duo", 1), true)
  assert.equal(isHuman("knight", 0), true)
  assert.equal(isHuman("knight", 1), false)
})

test("hops left never go below zero", () => {
  assert.equal(hopsLeft(3, 7), 4)
  assert.equal(hopsLeft(7, 7), 0)
  assert.equal(hopsLeft(8, 7), 0)
})

test("the next square glows for the youngest levels or after a miss", () => {
  assert.equal(guideSquare(4, 1, false, 2), 5)
  assert.equal(guideSquare(4, 3, false, 2), null)
  assert.equal(guideSquare(4, 3, true, 2), 5)
})

test("long roads dock the controls at the side and short roads under the board", () => {
  const rules = { wideAboveLines: 5, tallUpToLines: 2 }
  assert.deepEqual(dockSides(10, 10, rules), { wide: false, tall: true })
  assert.deepEqual(dockSides(30, 10, rules), { wide: false, tall: false })
  assert.deepEqual(dockSides(60, 10, rules), { wide: true, tall: false })
})
