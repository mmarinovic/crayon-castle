import assert from "node:assert/strict"
import { test } from "bun:test"
import { AppRoute, routeForTheme } from "../src/routes.ts"

test("pictures and packs print as real paths", () => {
  assert.equal(AppRoute.print(AppRoute.Picture({ params: { id: "money-tree-garden" } })), "/color/money-tree-garden")
  assert.equal(AppRoute.print(routeForTheme("animals")), "/packs/animals")
  assert.equal(AppRoute.print(routeForTheme("all")), "/")
})
