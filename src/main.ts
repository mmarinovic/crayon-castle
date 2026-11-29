import { Router } from "@effect/ui"
import { BrowserHost, BrowserRouter } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import logoUrl from "../assets/logo.svg"
import { App } from "./app.ts"
import { AppConfig } from "./config.ts"
import { loadImage } from "./platform/images.ts"
import { Pictures } from "./catalog/pictures.ts"
import { ArtworkStore } from "./services/artwork-store.ts"
import { Host } from "./services/host.ts"
import { KeyValueStore } from "./services/key-value-store.ts"
import { PreferencesStore } from "./services/preferences-store.ts"
import { AppRoute } from "./routes.ts"
import { Sound } from "./services/sound.ts"
import "./styles/app.css"

const RouterLayer = Layer.unwrap(
  Effect.gen(function* () {
    const host = yield* Host
    if (yield* host.isClaudeArtifact) {
      return BrowserRouter.layerHash({ routes: AppRoute })
    }
    const legacyPicture = location.hash.slice(1)
    if (legacyPicture.length > 0 && location.pathname === "/") {
      history.replaceState(null, "", AppRoute.print(AppRoute.Picture({ params: { id: legacyPicture } })))
    }
    return BrowserRouter.layer({ routes: AppRoute })
  })
)

const Platform = Layer.mergeAll(KeyValueStore.layerBrowser, RouterLayer, Sound.layerWebAudio).pipe(
  Layer.provideMerge(Host.layer)
)

const initialProps = Effect.gen(function* () {
  const preferences = yield* PreferencesStore.use((store) => store.load)
  document.documentElement.lang = preferences.language
  yield* ArtworkStore.use((store) =>
    store.forgetChanged(Object.fromEntries(Pictures.map((picture) => [picture.id, picture.version])))
  )
  const route = yield* Router.currentRoute(AppRoute)
  return { initialPreferences: preferences, route }
}).pipe(Effect.provide(Layer.mergeAll(PreferencesStore.layer, ArtworkStore.layer)))

const AppIcon = Layer.effectDiscard(
  Effect.gen(function* () {
    const host = yield* Host
    if (!(yield* host.isInstalledApp)) {
      return
    }
    const logo = yield* loadImage(logoUrl)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = AppConfig.appIconSize
    canvas.getContext("2d")?.drawImage(logo, 0, 0, AppConfig.appIconSize, AppConfig.appIconSize)
    yield* host.setAppIcon(canvas.toDataURL("image/png"))
  }).pipe(Effect.ignore, Effect.forkDetach)
)

const OfflineSupport = Layer.effectDiscard(
  Effect.gen(function* () {
    const host = yield* Host
    const runsInClaude = yield* host.isClaudeArtifact
    if (runsInClaude || !("serviceWorker" in navigator) || location.protocol !== "https:") {
      return
    }
    yield* Effect.tryPromise(() => navigator.serviceWorker.register(AppConfig.serviceWorkerUrl))
  }).pipe(Effect.ignore, Effect.forkDetach)
)

const Main = Layer.mergeAll(
  BrowserHost.mount(App, initialProps, document.getElementById("app") ?? document.body),
  AppIcon,
  OfflineSupport
).pipe(Layer.provide(Platform))

Layer.launch(Main).pipe(Effect.runFork)
