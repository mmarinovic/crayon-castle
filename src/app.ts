import { Command, Component, Router, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { Preferences, ThemeFilter } from "./domain/preferences.ts"
import { LanguageCode } from "./domain/language.ts"
import { LibraryPage } from "./features/library/library-page.ts"
import { StudioPage } from "./features/studio/studio-page.ts"
import { findPicture } from "./catalog/pictures.ts"
import { AppRoute, routeForTheme } from "./routes.ts"
import { isCustomPictureId } from "./services/picture-catalog.ts"
import { PreferencesStore } from "./services/preferences-store.ts"

const isKnownPicture = (pictureId: string): boolean =>
  findPicture(pictureId) !== undefined || isCustomPictureId(pictureId)

const packOf = (pictureId: string): ThemeFilter =>
  findPicture(pictureId)?.theme ?? (isCustomPictureId(pictureId) ? "custom" : "all")

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  PickedLibraryPicture: { pictureId: Schema.String },
  PickedLibraryTheme: { theme: ThemeFilter },
  RequestedCloseStudio: { pictureId: Schema.String },
  RequestedStudioPreferences: { preferences: Preferences },
  RequestedLanguage: { language: LanguageCode }
})

export class SavePreferences extends Command.Service<SavePreferences>()("app/SavePreferences", {
  args: { preferences: Preferences },
  mode: "switch"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* PreferencesStore
      return ({ preferences }) => store.save(preferences)
    })
  )
}

export const SetDocumentLanguage = Command.make(
  "SetDocumentLanguage",
  { args: { language: LanguageCode } },
  ({ language }) =>
    Effect.sync(() => {
      document.documentElement.lang = language
    }).pipe(Effect.as(Component.noop))
)

const go = (route: AppRoute) => Router.push(AppRoute, route).pipe(Command.asNoop)

const themeOf = (route: AppRoute): ThemeFilter => (route._tag === "Pack" ? route.params.pack : "all")

export const AppNoDeps = Html.component({
  name: "App",
  props: Schema.Struct({ initialPreferences: Preferences, route: AppRoute }),
  model: Schema.Struct({ preferences: Preferences, route: AppRoute }),
  message: AppMessage
}).make({
  init: ($) => ({ preferences: $.props.initialPreferences, route: $.props.route }),
  update: {
    ChangedRoute: ($, { route }) => $.evolve({ route }),
    PickedLibraryPicture: ($, { pictureId }) => $.run(go(AppRoute.Picture({ params: { id: pictureId } }))),
    PickedLibraryTheme: ($, { theme }) => $.run(go(routeForTheme(theme))),
    RequestedCloseStudio: ($, { pictureId }) => $.run(go(routeForTheme(packOf(pictureId)))),
    RequestedLanguage: ($, { language }) => {
      const preferences = { ...$.model.preferences, language }
      return $.evolve({ preferences })
        .run(SavePreferences.make({ preferences }))
        .run(SetDocumentLanguage.make({ language }))
    },
    RequestedStudioPreferences: ($, { preferences }) =>
      $.evolve({ preferences }).run(SavePreferences.make({ preferences }))
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  view: (h, { route, preferences }) =>
    route._tag === "Picture" && isKnownPicture(route.params.id)
      ? StudioPage(h, {
          key: AppRoute.printPath(route),
          props: { pictureId: route.params.id, preferences },
          onEmit: {
            RequestedClose: () => AppMessage.RequestedCloseStudio({ pictureId: route.params.id }),
            RequestedPreferences: ({ preferences }) => AppMessage.RequestedStudioPreferences({ preferences })
          }
        })
      : LibraryPage(h, {
          props: { preferences, theme: themeOf(route) },
          onEmit: {
            Picked: ({ pictureId }) => AppMessage.PickedLibraryPicture({ pictureId }),
            PickedTheme: ({ theme }) => AppMessage.PickedLibraryTheme({ theme }),
            RequestedLanguage: ({ language }) => AppMessage.RequestedLanguage({ language })
          }
        })
})

export const App = AppNoDeps.pipe(Component.provide(SavePreferences.layer.pipe(Layer.provide(PreferencesStore.layer))))
