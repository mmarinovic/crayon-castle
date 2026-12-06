import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import {
  countOn,
  firstMiss,
  freeOrder,
  makePizzaOrder,
  orderMet,
  pizzaLevel,
  placeTopping,
  removeTopping,
  spotAt,
  spotsFor
} from "../src/engine/pizza-maker.ts"
import type { PizzaOrder, PlacedTopping } from "../src/engine/pizza-maker.ts"

const levels = AppConfig.pizzaMaker.levels.length

const build = (order: PizzaOrder): ReadonlyArray<PlacedTopping> =>
  order.halves.reduce<ReadonlyArray<PlacedTopping>>(
    (placed, asks, half) =>
      asks.reduce(
        (more, ask) =>
          Array.from({ length: ask.count }).reduce<ReadonlyArray<PlacedTopping>>(
            (done) => placeTopping(done, ask.topping, half, order.halves.length),
            more
          ),
        placed
      ),
    []
  )

test("orders ask for the level's toppings and counts, offer them all, and give each half its own toppings", () => {
  for (let level = 1; level <= levels; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const order = makePizzaOrder(level, seed)
      const spec = pizzaLevel(level)
      assert.equal(order.halves.length, spec.halves ? 2 : 1)
      for (const asks of order.halves) {
        assert.equal(asks.length, spec.kinds)
        for (const ask of asks) {
          assert.ok(ask.count >= spec.counts[0] && ask.count <= spec.counts[1])
          assert.ok(order.toppings.includes(ask.topping))
        }
      }
      const [left, right] = order.halves
      if (left !== undefined && right !== undefined) {
        assert.ok(left.every((ask) => !right.some((other) => other.topping === ask.topping)))
      }
      assert.ok(order.toppings.length > order.halves.flat().length)
      assert.deepEqual(makePizzaOrder(level, seed), order)
    }
  }
})

test("a pizza matches only with exactly the asked toppings on each half", () => {
  const order = makePizzaOrder(6, 9)
  const placed = build(order)
  assert.equal(orderMet(order, placed), true)
  assert.equal(firstMiss(order, placed), null)
  const first = order.halves[0]?.[0]
  assert.ok(first !== undefined)
  assert.equal(countOn(placed, 0, first.topping), first.count)
  const fewer = removeTopping(placed, 0)
  assert.deepEqual(firstMiss(order, fewer), { half: 0, topping: first.topping })
  const wrongHalf = placeTopping(placed, first.topping, 1, 2)
  assert.deepEqual(firstMiss(order, wrongHalf), { half: 1, topping: first.topping })
  const decoy = order.toppings.find((topping) => !order.halves.flat().some((ask) => ask.topping === topping))
  assert.ok(decoy !== undefined)
  assert.equal(orderMet(order, placeTopping(placed, decoy, 0, 2)), false)
})

test("toppings take free spots that stay inside the pizza and on their own half", () => {
  let placed: ReadonlyArray<PlacedTopping> = []
  for (let index = 0; index < spotsFor(2) + 3; index++) {
    placed = placeTopping(placed, "olive", 1, 2)
  }
  assert.equal(placed.length, spotsFor(2))
  assert.deepEqual(removeTopping(placed, 2).length, spotsFor(2) - 1)
  assert.equal(placeTopping(removeTopping(placed, 2), "olive", 1, 2).at(-1)?.spot, 2)
  for (let spot = 0; spot < spotsFor(2); spot++) {
    const left = spotAt(spot, 0, 2)
    const right = spotAt(spot, 1, 2)
    assert.ok(left.x < 0 && right.x > 0)
    assert.ok(Math.hypot(left.x, left.y) < 0.8)
  }
  for (let spot = 0; spot < spotsFor(1); spot++) {
    assert.ok(Math.hypot(spotAt(spot, 0, 1).x, spotAt(spot, 0, 1).y) < 0.8)
  }
  assert.equal(freeOrder.halves.length, 1)
  assert.equal(freeOrder.toppings.length, 6)
})
