import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { History, historyLimit } from "../src/engine/history.ts"

test("history pops the newest item first", () => {
  const history = new History<string>(5)
  for (const item of ["a", "b", "c"]) {
    history.push(item)
  }
  assert.equal(history.size, 3)
  assert.equal(history.pop(), "c")
  assert.equal(history.pop(), "b")
  assert.equal(history.size, 1)
})

test("history forgets the oldest item past its limit", () => {
  const history = new History<number>(3)
  for (const item of [1, 2, 3, 4, 5]) {
    history.push(item)
  }
  assert.equal(history.size, 3)
  assert.deepEqual([history.pop(), history.pop(), history.pop(), history.pop()], [5, 4, 3, undefined])
})

test("an empty or cleared history pops nothing", () => {
  const history = new History<number>(2)
  assert.equal(history.pop(), undefined)
  for (const item of [1, 2]) {
    history.push(item)
  }
  history.clear()
  assert.equal(history.size, 0)
  assert.equal(history.pop(), undefined)
})

test("the undo limit shrinks for big frames but keeps a few steps", () => {
  const budget = AppConfig.undoMemoryBytes
  assert.equal(historyLimit(20, 1000), 20)
  assert.equal(historyLimit(20, Math.floor(budget / 9)), 9)
  assert.equal(historyLimit(20, budget * 2), AppConfig.undoMinimum)
})
