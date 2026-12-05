import assert from "node:assert/strict"
import { test } from "bun:test"
import { appsIn, CastleApps, Rooms } from "../src/catalog/castle.ts"
import { CastleAppIds } from "../src/domain/castle.ts"
import { Strings } from "../src/generated/locales.ts"

test("every app is listed once and every room has something open to play", () => {
  assert.deepEqual(CastleApps.map((app) => app.id).sort(), [...CastleAppIds].sort())
  for (const room of Rooms) {
    assert.ok(appsIn(room.id).length > 0, room.id)
  }
})

test("every room and app has a name in English", () => {
  for (const room of Rooms) {
    assert.ok(Strings.en.rooms[room.id].name.length > 0)
  }
  for (const app of CastleApps) {
    assert.ok(Strings.en.apps[app.id].name.length > 0)
  }
})
