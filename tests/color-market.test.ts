import assert from "node:assert/strict"
import { test } from "bun:test"
import { MarketColors, MarketShapes } from "../src/constants/color-market.ts"
import {
  currentAsk,
  hintIndex,
  isOrderDone,
  leftFor,
  MarketLevelCount,
  marketRound,
  shelfGrid,
  tapResult
} from "../src/engine/color-market.ts"
import type { MarketRound } from "../src/engine/color-market.ts"
import { seededRandom } from "../src/engine/random.ts"

const kindOf = (id: string) => MarketColors.find((color) => color.id === id)?.kind

test("every level fills the shelf with exactly the ordered amount of each color", () => {
  for (let level = 1; level <= MarketLevelCount; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const round = marketRound(level, MarketColors, MarketShapes, seededRandom(seed * 7 + level))
      assert.ok(round.orders.length >= 1)
      for (const order of round.orders) {
        const onShelf = round.shelf.filter((item) => item.color === order.color).length
        assert.equal(onShelf, order.count, `level ${level} seed ${seed} has ${order.color}`)
      }
      const colors = new Set(round.shelf.map((item) => item.color))
      assert.ok(colors.size > round.orders.length, `level ${level} has other colors too`)
    }
  }
})

test("young levels ask for core colors and older levels for finer names", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const easy = marketRound(1, MarketColors, MarketShapes, seededRandom(seed))
    assert.ok(easy.orders.every((order) => ["red", "blue", "yellow", "green"].includes(order.color)))
    assert.ok(easy.shelf.length <= 6)
    const middle = marketRound(4, MarketColors, MarketShapes, seededRandom(seed))
    assert.ok(middle.orders.every((order) => ["light", "dark"].includes(kindOf(order.color) ?? "")))
    const fine = marketRound(9, MarketColors, MarketShapes, seededRandom(seed))
    assert.equal(fine.orders.length, 3)
    assert.ok(fine.orders.every((order) => kindOf(order.color) === "fine"))
  }
})

test("light and dark orders sit beside their own family", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const round = marketRound(4, MarketColors, MarketShapes, seededRandom(seed))
    const target = MarketColors.find((color) => color.id === round.orders[0]?.color)
    const family = target?.family
    assert.ok(round.shelf.some((item) => item.color === family))
  }
})

test("taps fill the order and the basket knows when it is done", () => {
  const round: MarketRound = {
    orders: [{ color: "red", count: 2 }],
    shelf: [
      { color: "red", shape: "ball" },
      { color: "blue", shape: "cup" },
      { color: "red", shape: "hat" }
    ]
  }
  assert.equal(currentAsk(round, []), "red")
  assert.equal(hintIndex(round, []), 0)
  assert.equal(tapResult(round, [], 1), "wrong")
  assert.equal(tapResult(round, [], 0), "take")
  assert.equal(tapResult(round, [0], 0), "gone")
  assert.equal(leftFor(round, [0], "red"), 1)
  assert.equal(hintIndex(round, [0]), 2)
  assert.equal(isOrderDone(round, [0]), false)
  assert.equal(isOrderDone(round, [0, 2]), true)
  assert.equal(currentAsk(round, [0, 2]), null)
})

test("the shelf grid grows a row on wide screens and a column on tall ones as the shelf fills", () => {
  const rules = { wideTwoRowsUpTo: 8, tallTwoColumnsUpTo: 6 }
  assert.deepEqual(shelfGrid(6, rules), { wide: { columns: 3, rows: 2 }, tall: { columns: 2, rows: 3 } })
  assert.deepEqual(shelfGrid(8, rules), { wide: { columns: 4, rows: 2 }, tall: { columns: 3, rows: 3 } })
  assert.deepEqual(shelfGrid(9, rules), { wide: { columns: 3, rows: 3 }, tall: { columns: 3, rows: 3 } })
  assert.deepEqual(shelfGrid(12, rules), { wide: { columns: 4, rows: 3 }, tall: { columns: 3, rows: 4 } })
})
