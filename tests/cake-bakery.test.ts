import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { MaxCandles } from "../src/constants/cake-bakery.ts"
import { cakeLevel, candlesFit, clampCandles, layerFits, layersDone, makeCakeOrder } from "../src/engine/cake-bakery.ts"

const levels = AppConfig.cakeBakery.levels.length

test("orders use the offered flavors, never stack one flavor twice in a row, and keep candles in range", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const order = makeCakeOrder(level, seed)
      const spec = cakeLevel(level)
      assert.equal(order.layers.length, spec.layers)
      assert.equal(order.flavors.length, spec.flavors)
      assert.ok(order.layers.every((flavor) => order.flavors.includes(flavor)))
      order.layers.forEach((flavor, index) => assert.notEqual(flavor, order.layers[index - 1]))
      assert.ok(order.candles >= spec.candles[0] && order.candles <= spec.candles[1])
      assert.ok(order.candles <= MaxCandles)
    }
  }
})

test("layers go on bottom first and only the asked number of candles serves the cake", () => {
  const order = makeCakeOrder(5, 7)
  const bottom = order.layers[0]
  assert.ok(bottom !== undefined)
  assert.equal(layerFits(order, 0, bottom), true)
  assert.equal(layersDone(order, order.layers.length - 1), false)
  assert.equal(layersDone(order, order.layers.length), true)
  assert.equal(candlesFit(order, order.candles), true)
  assert.equal(candlesFit(order, order.candles + 1), false)
  assert.equal(clampCandles(-1), 0)
  assert.equal(clampCandles(MaxCandles + 3), MaxCandles)
  assert.deepEqual(makeCakeOrder(5, 7), order)
})
