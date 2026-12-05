import assert from "node:assert/strict"
import { test } from "bun:test"
import { indexedDragIds } from "../src/board/gestures/drag-ids.ts"

test("indexed drag ids print with their prefix and read back only their own kind", () => {
  const jars = indexedDragIds("jar")
  assert.equal(jars.id(3), "jar-3")
  assert.equal(jars.parse("jar-3"), 3)
  assert.equal(jars.parse("rung-3"), null)
  assert.equal(jars.parse("jar-x"), null)
  assert.equal(jars.parse("jar-1.5"), null)
  assert.equal(jars.parse(null), null)
})
