import assert from "node:assert/strict"
import { test } from "bun:test"
import { Option } from "effect"
import { GameIds, RoomIds } from "../src/domain/castle.ts"
import { ThemeFilter } from "../src/domain/preferences.ts"
import { AppRoute, routeForTheme } from "../src/routes.ts"
import { PictureId } from "../src/domain/ids.ts"

test("pictures and packs print as real paths", () => {
  assert.equal(
    AppRoute.print(AppRoute.Picture({ params: { id: PictureId.make("money-tree-garden") } })),
    "/color/money-tree-garden"
  )
  assert.equal(AppRoute.print(routeForTheme("animals")), "/packs/animals")
  assert.equal(AppRoute.print(routeForTheme("all")), "/coloring")
  assert.equal(AppRoute.print(AppRoute.Home()), "/")
  assert.equal(AppRoute.print(AppRoute.Room({ params: { room: "make" } })), "/rooms/make")
  assert.equal(AppRoute.print(AppRoute.Gallery()), "/gallery")
  assert.equal(AppRoute.print(AppRoute.MixingLab()), "/play/mixing-lab")
})

const parsed = (url: string) => Option.getOrUndefined(AppRoute.parse(url))

const everyRoute: ReadonlyArray<AppRoute> = [
  AppRoute.Home(),
  AppRoute.Coloring(),
  AppRoute.Gallery(),
  AppRoute.MixingLab(),
  AppRoute.Picture({ params: { id: PictureId.make("money-tree-garden") } }),
  AppRoute.Picture({ params: { id: PictureId.make("custom-1234") } }),
  ...RoomIds.map((room) => AppRoute.Room({ params: { room } })),
  ...GameIds.map((game) => AppRoute.Game({ params: { game } })),
  ...ThemeFilter.literals.map((pack) => AppRoute.Pack({ params: { pack } }))
]

test("every route prints to a path that parses back to the same route", () => {
  for (const route of everyRoute) {
    const path = AppRoute.print(route)
    assert.deepEqual(parsed(path), route, path)
  }
})

test("games print under /games", () => {
  assert.equal(AppRoute.print(AppRoute.Game({ params: { game: "shape-mosaic" } })), "/games/shape-mosaic")
  assert.equal(parsed("/games/shape-mosaic")?._tag, "Game")
})

test("an unknown room, game, pack or path falls back to Not found", () => {
  for (const url of ["/rooms/attic", "/games/chess", "/packs/robots-from-mars", "/nowhere", "/color"]) {
    assert.equal(parsed(url)?._tag, "NotFound", url)
  }
})
