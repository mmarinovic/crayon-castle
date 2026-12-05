import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppConfig } from "../src/config.ts"

test("each picked-count ladder has one level per count", () => {
  assert.equal(AppConfig.jigsaw.ladder.maxLevel, AppConfig.jigsaw.pieceCounts.length)
  assert.equal(AppConfig.memory.ladder.maxLevel, AppConfig.memory.cardCounts.length)
  assert.equal(AppConfig.spotTheDifference.ladder.maxLevel, AppConfig.spotTheDifference.counts.length)
})
