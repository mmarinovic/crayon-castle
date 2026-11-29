import { Route } from "@effect/ui"
import { Schema } from "effect"
import { ThemeFilter } from "./domain/preferences.ts"

export const AppRoute = Route.union({
  Home: Route.make("/"),
  Pack: Route.make("/packs/:pack", { params: { pack: ThemeFilter } }),
  Picture: Route.make("/color/:id", { params: { id: Schema.String } }),
  NotFound: Route.make("/*")
})
export type AppRoute = typeof AppRoute.Type

export const routeForTheme = (theme: ThemeFilter): AppRoute =>
  theme === "all" ? AppRoute.Home() : AppRoute.Pack({ params: { pack: theme } })
