import { describe, expect, test } from "bun:test"
import { memoLast, memoRecent } from "../src/engine/memo.ts"

describe("memoLast", () => {
  test("reuses the result while the arguments stay the same", () => {
    let calls = 0
    const square = memoLast((value: number) => {
      calls += 1
      return { value: value * value }
    })
    const first = square(3)
    expect(square(3)).toBe(first)
    expect(calls).toBe(1)
    expect(square(4).value).toBe(16)
    expect(calls).toBe(2)
    expect(square(3)).not.toBe(first)
    expect(calls).toBe(3)
  })

  test("compares object arguments by identity", () => {
    let calls = 0
    const size = memoLast((items: ReadonlyArray<number>) => {
      calls += 1
      return items.length
    })
    const items = [1, 2]
    size(items)
    size(items)
    size([1, 2])
    expect(calls).toBe(2)
  })
})

describe("memoRecent", () => {
  test("keeps the most recently used results up to its size", () => {
    let calls = 0
    const double = memoRecent(2, (value: number) => {
      calls += 1
      return { value: value * 2 }
    })
    const one = double(1)
    const two = double(2)
    expect(double(1)).toBe(one)
    expect(double(2)).toBe(two)
    expect(calls).toBe(2)
    double(3)
    expect(calls).toBe(3)
    expect(double(2)).toBe(two)
    expect(double(1)).not.toBe(one)
    expect(calls).toBe(4)
  })
})
