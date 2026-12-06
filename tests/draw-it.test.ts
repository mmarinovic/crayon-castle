import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"
import { DrawPromptIds, DrawPrompts } from "../src/constants/draw-it.ts"
import { drawPromptById, drawPromptFor, promptsAt } from "../src/engine/draw-it.ts"

const config = AppConfig.drawIt

test("every level has at least three things to draw, each with a picture card", () => {
  assert.deepEqual(
    DrawPrompts.map((prompt) => prompt.id),
    [...DrawPromptIds]
  )
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    const pool = promptsAt(level)
    assert.ok(pool.length >= 3, String(level))
    assert.ok(
      pool.every((prompt) => prompt.level === level && prompt.art.length > 0),
      String(level)
    )
  }
})

test("levels past the last pool keep the hardest prompts, and level zero the easiest", () => {
  assert.deepEqual(promptsAt(config.ladder.maxLevel + 3), promptsAt(config.ladder.maxLevel))
  assert.deepEqual(promptsAt(0), promptsAt(1))
})

test("the next prompt is never one of the last few drawn", () => {
  for (let level = 1; level <= config.ladder.maxLevel; level++) {
    const first = drawPromptFor(level, 5)
    const second = drawPromptFor(level, 9, [first.id])
    assert.notEqual(second.id, first.id)
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const third = drawPromptFor(level, seed, [first.id, second.id]).id
      assert.notEqual(third, first.id)
      assert.notEqual(third, second.id)
    }
  }
  assert.equal(drawPromptById("cat")?.level, 3)
  assert.equal(drawPromptById("dragon"), undefined)
})
