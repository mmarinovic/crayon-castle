import assert from "node:assert/strict"
import { test } from "bun:test"
import { dayKey, pickPictureOfTheDay } from "../src/catalog/picture-of-the-day.ts"
import { Pictures } from "../src/catalog/pictures.ts"

test("the picture of the day is the same all day and changes between days", () => {
  const today = pickPictureOfTheDay(Pictures, "2026-11-28", () => false)
  assert.equal(pickPictureOfTheDay(Pictures, "2026-11-28", () => false)?.id, today?.id)
  const days = new Set(
    Array.from({ length: 10 }, (_, day) => pickPictureOfTheDay(Pictures, `2026-12-${day + 10}`, () => false)?.id)
  )
  assert.ok(days.size > 5)
})

test("the picture of the day is never one already colored or an alphabet letter", () => {
  const colored = new Set<string>()
  for (let round = 0; round < 50; round++) {
    const picked = pickPictureOfTheDay(Pictures, "2026-11-28", (id) => colored.has(id))
    assert.ok(picked)
    assert.ok(!colored.has(picked.id))
    assert.ok(!picked.theme.startsWith("alphabet"))
    colored.add(picked.id)
  }
})

test("a pack in season is preferred", () => {
  const picked = pickPictureOfTheDay(Pictures, "2026-12-05", () => false, ["christmas"])
  assert.equal(picked?.theme, "christmas")
})

test("nothing left to color gives no picture", () => {
  assert.equal(
    pickPictureOfTheDay(Pictures, "2026-11-28", () => true),
    undefined
  )
})

test("day keys are zero padded local dates", () => {
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05")
})
