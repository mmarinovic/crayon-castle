import assert from "node:assert/strict"
import { test } from "bun:test"
import { Story } from "@effect/ui/testing"
import { DefaultPreferences } from "../src/domain/preferences.ts"
import { InkPressPageNoDeps } from "../src/features/ink-press/ink-press-page.ts"

test("printing again after a restart cuts the first roller wait", () => {
  const s = Story.start(InkPressPageNoDeps, { preferences: { ...DefaultPreferences, sound: false } })
  s.loaded("progress", []).send({ _tag: "ClickedPrint" })
  assert.equal(s.model.phase, "rolling")
  s.send({ _tag: "ClickedRestart" }).send({ _tag: "ClickedPrint" })
  assert.equal(s.model.phase, "rolling")
  assert.equal(s.pending.length, 1)
  assert.equal(s.interrupted.length, 1)
})
