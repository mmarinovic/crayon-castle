import { Command, Component, Router, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { Preferences, ThemeFilter } from "./domain/preferences.ts"
import { LanguageCode } from "./domain/language.ts"
import { LibraryPage } from "./features/library/library-page.ts"
import { CastlePage } from "./features/castle/castle-page.ts"
import { CastleNav } from "./features/castle/castle-nav.ts"
import type { NavPlace } from "./features/castle/castle-nav-message.ts"
import { textFor } from "./i18n/text.ts"
import { AppConfig } from "./config.ts"
import type { CastleAppId, RoomId } from "./domain/castle.ts"
import { GamePage } from "./game-pages.ts"
import { CastleApps } from "./catalog/castle.ts"
import { findPicture } from "./catalog/pictures.ts"
import { AppRoute, routeForTheme } from "./routes.ts"
import { isCustomPictureId } from "./services/picture-catalog.ts"
import { PreferencesStore } from "./services/preferences-store.ts"
import { CelebrateLayer } from "./commands/celebrate.ts"
import { SpeakWords } from "./commands/speak-words.ts"
import { HasVoice } from "./queries/has-voice.ts"
import { HowToPlay } from "./components/how-to-play.ts"
import { GameLoading } from "./components/game-loading.ts"
import { PictureId } from "./domain/ids.ts"
import { TrayToggle } from "./components/tray-toggle.ts"

const StudioPage = Component.lazy("StudioPage", () =>
  import("./features/studio/studio-page.ts").then((module) => module.StudioPage)
)

const MixingLabPage = Component.lazy("MixingLabPage", () =>
  import("./features/mixing-lab/mixing-lab-page.ts").then((module) => module.MixingLabPageLive)
)

const isKnownPicture = (pictureId: PictureId): boolean =>
  findPicture(pictureId) !== undefined || isCustomPictureId(pictureId)

const packOf = (pictureId: PictureId): ThemeFilter =>
  findPicture(pictureId)?.theme ?? (isCustomPictureId(pictureId) ? "custom" : "all")

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  OpenedRoute: { route: AppRoute },
  PickedLibraryPicture: { pictureId: PictureId },
  PickedLibraryTheme: { theme: ThemeFilter },
  RequestedCloseStudio: { pictureId: PictureId },
  RequestedStudioPreferences: { preferences: Preferences },
  RequestedLanguage: { language: LanguageCode },
  RequestedVoice: { voice: Schema.Boolean },
  RequestedBar: { bar: Schema.Boolean },
  RequestedSound: { sound: Schema.Boolean },
  ToggledTray: {}
})
type AppMessage = typeof AppMessage.Type

export class SavePreferences extends Command.Service<SavePreferences>()("app/SavePreferences", {
  args: { preferences: Preferences },
  mode: "switch"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* PreferencesStore
      return ({ preferences }) =>
        store
          .save(preferences)
          .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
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

export const SetDocumentSounds = Command.make("SetDocumentSounds", { args: { sound: Schema.Boolean } }, ({ sound }) =>
  Effect.sync(() => {
    document.documentElement.dataset[AppConfig.tapSound.attribute] = sound ? "on" : "off"
  }).pipe(Effect.as(Component.noop))
)

const ScrollToTop = Command.make("ScrollToTop", { args: {} }, () =>
  Effect.sync(() => window.scrollTo(0, 0)).pipe(Effect.as(Component.noop))
)

const roomOf = (app: CastleAppId): RoomId => CastleApps.find((candidate) => candidate.id === app)?.room ?? "play"

const roomRoute = (app: CastleAppId): AppRoute => AppRoute.Room({ params: { room: roomOf(app) } })

const appOf = (route: AppRoute): CastleAppId | null => {
  switch (route._tag) {
    case "Game":
      return route.params.game
    case "MixingLab":
      return "mixing-lab"
    case "Picture":
      return "coloring-pages"
    default:
      return null
  }
}

const placeOf = (route: AppRoute): NavPlace | null => {
  switch (route._tag) {
    case "Home":
    case "NotFound":
      return "castle"
    case "Room":
      return route.params.room
    case "Gallery":
      return "mine"
    case "Pack":
      return route.params.pack === "mine" ? "mine" : route.params.pack === "custom" ? "make" : "color"
    case "Coloring":
    case "Picture":
      return "color"
    case "Game":
      return roomOf(route.params.game)
    case "MixingLab":
      return roomOf("mixing-lab")
    default:
      return null
  }
}

const Nav = (h: Html.H<AppMessage>, route: AppRoute, preferences: Preferences) =>
  CastleNav(h, {
    key: "nav",
    props: {
      language: preferences.language,
      voice: preferences.voice,
      bar: preferences.bar,
      sound: preferences.sound,
      place: placeOf(route),
      app: appOf(route)
    },
    onEmit: {
      Opened: ({ route }) => AppMessage.OpenedRoute({ route }),
      RequestedLanguage: ({ language }) => AppMessage.RequestedLanguage({ language }),
      RequestedVoice: ({ voice }) => AppMessage.RequestedVoice({ voice }),
      RequestedBar: ({ bar }) => AppMessage.RequestedBar({ bar }),
      RequestedSound: ({ sound }) => AppMessage.RequestedSound({ sound })
    }
  })

const Fold = (h: Html.H<AppMessage>, preferences: Preferences) =>
  TrayToggle(h, {
    shown: preferences.tray,
    label: textFor(preferences.language).strings.ui.foldColors,
    message: AppMessage.ToggledTray()
  })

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
    OpenedRoute: ($, { route }) => $.run(go(route)).run(ScrollToTop.make({})),
    PickedLibraryPicture: ($, { pictureId }) => $.run(go(AppRoute.Picture({ params: { id: pictureId } }))),
    PickedLibraryTheme: ($, { theme }) => $.run(go(routeForTheme(theme))),
    RequestedCloseStudio: ($, { pictureId }) =>
      $.run(
        go(
          packOf(pictureId) === "cards-and-masks"
            ? AppRoute.Game({ params: { game: "cards-and-masks" } })
            : routeForTheme(packOf(pictureId))
        )
      ),
    RequestedLanguage: ($, { language }) => {
      const preferences = { ...$.model.preferences, language }
      return $.evolve({ preferences })
        .run(SavePreferences.make({ preferences }))
        .run(SetDocumentLanguage.make({ language }))
    },
    RequestedVoice: ($, { voice }) => {
      const preferences = { ...$.model.preferences, voice }
      return $.evolve({ preferences }).run(SavePreferences.make({ preferences }))
    },
    RequestedBar: ($, { bar }) => {
      const preferences = { ...$.model.preferences, bar }
      return $.evolve({ preferences }).run(SavePreferences.make({ preferences }))
    },
    ToggledTray: ($) => {
      const preferences = { ...$.model.preferences, tray: !$.model.preferences.tray }
      return $.evolve({ preferences }).run(SavePreferences.make({ preferences }))
    },
    RequestedSound: ($, { sound }) => {
      const preferences = { ...$.model.preferences, sound }
      return $.evolve({ preferences }).run(SavePreferences.make({ preferences })).run(SetDocumentSounds.make({ sound }))
    },
    RequestedStudioPreferences: ($, { preferences }) =>
      $.evolve({ preferences }).run(SavePreferences.make({ preferences }))
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  view: (h, { route, preferences }) =>
    route._tag === "Picture" && isKnownPicture(route.params.id)
      ? h.div.children(
          StudioPage(h, {
            key: AppRoute.printPath(route),
            props: { pictureId: route.params.id, preferences },
            fallback: (result) => GameLoading(h, result._tag === "Failure", textFor(preferences.language)),
            onEmit: {
              RequestedClose: () => AppMessage.RequestedCloseStudio({ pictureId: route.params.id }),
              RequestedPreferences: ({ preferences }) => AppMessage.RequestedStudioPreferences({ preferences })
            }
          }),
          HowToPlay(h, "coloring-pages", preferences),
          Fold(h, preferences),
          Nav(h, route, preferences)
        )
      : route._tag === "Game"
        ? h.div.children(
            GamePage(h, route.params.game, preferences, {
              back: () => AppMessage.OpenedRoute({ route: roomRoute(route.params.game) }),
              preferences: (preferences) => AppMessage.RequestedStudioPreferences({ preferences })
            }),
            HowToPlay(h, route.params.game, preferences),
            Fold(h, preferences),
            Nav(h, route, preferences)
          )
        : route._tag === "MixingLab"
          ? h.div.children(
              MixingLabPage(h, {
                props: { preferences },
                fallback: (result) => GameLoading(h, result._tag === "Failure", textFor(preferences.language)),
                onEmit: {
                  RequestedPreferences: ({ preferences }) => AppMessage.RequestedStudioPreferences({ preferences })
                }
              }),
              HowToPlay(h, "mixing-lab", preferences),
              Fold(h, preferences),
              Nav(h, route, preferences)
            )
          : h.div.children(
              route._tag === "Home" || route._tag === "Room" || route._tag === "NotFound"
                ? CastlePage(h, {
                    props: { language: preferences.language, room: route._tag === "Room" ? route.params.room : null },
                    onEmit: { Opened: ({ route }) => AppMessage.OpenedRoute({ route }) }
                  })
                : LibraryPage(h, {
                    key: route._tag === "Gallery" ? "gallery" : "pictures",
                    props: {
                      preferences,
                      theme: themeOf(route),
                      startTab: route._tag === "Gallery" ? "gallery" : "pictures"
                    },
                    onEmit: {
                      Picked: ({ pictureId }) => AppMessage.PickedLibraryPicture({ pictureId }),
                      PickedTheme: ({ theme }) => AppMessage.PickedLibraryTheme({ theme }),
                      RequestedCastle: () => AppMessage.OpenedRoute({ route: AppRoute.Home() })
                    }
                  }),
              Nav(h, route, preferences)
            )
})

export const App = AppNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      SavePreferences.layer.pipe(Layer.provide(PreferencesStore.layer)),
      CelebrateLayer,
      SpeakWords.layer,
      HasVoice.layer
    )
  )
)
