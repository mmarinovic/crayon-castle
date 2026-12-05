import { Route } from "@effect/ui"
import { GameId, RoomId } from "./domain/castle.ts"
import { PictureId } from "./domain/ids.ts"
import { ThemeFilter } from "./domain/preferences.ts"

export const AppRoute = Route.union({
  Home: Route.make("/"),
  Room: Route.make("/rooms/:room", { params: { room: RoomId } }),
  Coloring: Route.make("/coloring"),
  Gallery: Route.make("/gallery"),
  MixingLab: Route.make("/play/mixing-lab"),
  Game: Route.make("/games/:game", { params: { game: GameId } }),
  Pack: Route.make("/packs/:pack", { params: { pack: ThemeFilter } }),
  Picture: Route.make("/color/:id", { params: { id: PictureId } }),
  NotFound: Route.make("/*")
})
export type AppRoute = typeof AppRoute.Type

export const routeForTheme = (theme: ThemeFilter): AppRoute =>
  theme === "all" ? AppRoute.Coloring() : AppRoute.Pack({ params: { pack: theme } })
