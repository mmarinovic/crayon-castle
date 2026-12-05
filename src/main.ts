import { Router } from "@effect/ui"
import { BrowserHost, BrowserRouter } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import logoUrl from "../assets/logo.svg"
import { App } from "./app.ts"
import { AppConfig } from "./config.ts"
import { loadImage } from "./platform/images.ts"
import { Pictures } from "./catalog/pictures.ts"
import { ArtworkStore } from "./services/artwork-store.ts"
import { GalleryStore } from "./services/gallery-store.ts"
import { GameProgress } from "./services/game-progress.ts"
import { MyStickerStore } from "./services/my-sticker-store.ts"
import { PictureCatalog } from "./services/picture-catalog.ts"
import { Host } from "./services/host.ts"
import { KeyValueStore } from "./services/key-value-store.ts"
import { PreferencesStore } from "./services/preferences-store.ts"
import { AppRoute } from "./routes.ts"
import { AudioEngine } from "./services/audio-engine.ts"
import { Celebration } from "./services/celebration.ts"
import { Sound } from "./services/sound.ts"
import { Voice } from "./services/voice.ts"
import { PictureId } from "./domain/ids.ts"
import { LanguageLinkParam, linkedLanguage } from "./i18n/text.ts"
import "./styles/app.css"

const RouterLayer = Layer.unwrap(
  Effect.gen(function* () {
    const host = yield* Host
    if (yield* host.isClaudeArtifact) {
      return BrowserRouter.layerHash({ routes: AppRoute })
    }
    const legacyPicture = location.hash.slice(1)
    if (legacyPicture.length > 0 && location.pathname === "/") {
      history.replaceState(
        null,
        "",
        AppRoute.print(AppRoute.Picture({ params: { id: PictureId.make(legacyPicture) } }))
      )
    }
    return BrowserRouter.layer({ routes: AppRoute })
  })
)

const dropLanguageParam = () => {
  const url = new URL(location.href)
  url.searchParams.delete(LanguageLinkParam)
  history.replaceState(history.state, "", url)
}

const Platform = Layer.mergeAll(
  KeyValueStore.layerDevice,
  RouterLayer,
  Sound.layerWebAudio,
  Celebration.layerBrowser,
  Voice.layerBrowser
).pipe(Layer.provideMerge(Layer.mergeAll(Host.layer, AudioEngine.layerWebAudio)))

const SharedStores = Layer.mergeAll(
  ArtworkStore.layer,
  GalleryStore.layer,
  PictureCatalog.layer,
  MyStickerStore.layer,
  GameProgress.layer
).pipe(Layer.provideMerge(Platform))

const initialProps = Effect.gen(function* () {
  const preferences = yield* PreferencesStore.use((store) =>
    store.load.pipe(
      Effect.flatMap((stored) => {
        const linked = linkedLanguage(location.search)
        if (linked === undefined) {
          return Effect.succeed(stored)
        }
        const chosen = { ...stored, language: linked }
        return store
          .save(chosen)
          .pipe(
            Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }),
            Effect.andThen(Effect.sync(dropLanguageParam)),
            Effect.as(chosen)
          )
      })
    )
  )
  document.documentElement.lang = preferences.language
  document.documentElement.dataset[AppConfig.tapSound.attribute] = preferences.sound ? "on" : "off"
  yield* ArtworkStore.use((store) =>
    store
      .forgetChanged(Pictures)
      .pipe(Effect.catchTags({ StorageFull: () => Effect.void, StorageUnavailable: () => Effect.void }))
  )
  const route = yield* Router.currentRoute(AppRoute)
  return { initialPreferences: preferences, route }
}).pipe(Effect.provide(PreferencesStore.layer))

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
  }).pipe(
    Effect.catchTag("ImageLoadFailed", () => Effect.void),
    Effect.forkDetach
  )
)

const OfflineSupport = Layer.effectDiscard(
  Effect.gen(function* () {
    const host = yield* Host
    const runsInClaude = yield* host.isClaudeArtifact
    if (runsInClaude || !("serviceWorker" in navigator) || location.protocol !== "https:") {
      return
    }
    yield* Effect.tryPromise(() => navigator.serviceWorker.register(AppConfig.serviceWorkerUrl))
  }).pipe(
    Effect.catchTag("UnknownError", () => Effect.void),
    Effect.forkDetach
  )
)

const ReloadOnStaleChunk = Layer.effectDiscard(
  Effect.acquireRelease(
    Effect.sync(() => {
      const key = `${AppConfig.storagePrefix}chunk-reload`
      const reload = (event: Event) => {
        const last = Number(sessionStorage.getItem(key) ?? 0)
        if (!navigator.onLine || Date.now() - last < AppConfig.staleChunkReloadGapMs) {
          return
        }
        event.preventDefault()
        sessionStorage.setItem(key, String(Date.now()))
        location.reload()
      }
      window.addEventListener("vite:preloadError", reload)
      return reload
    }),
    (reload) => Effect.sync(() => window.removeEventListener("vite:preloadError", reload))
  )
)

const tappable = "button:not(:disabled), a[href], [role=button], [role=switch], [role=tab], summary"

const tapListener = (tap: Effect.Effect<void>) => (event: PointerEvent) => {
  if (
    document.documentElement.dataset[AppConfig.tapSound.attribute] === "on" &&
    document.elementFromPoint(event.clientX, event.clientY)?.closest(tappable)
  ) {
    Effect.runFork(tap)
  }
}

const TapSounds = Layer.effectDiscard(
  Effect.gen(function* () {
    const sound = yield* Sound
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const listener = tapListener(sound.tap)
        document.addEventListener("pointerdown", listener, { capture: true, passive: true })
        return listener
      }),
      (listener) => Effect.sync(() => document.removeEventListener("pointerdown", listener, { capture: true }))
    )
  })
)

const Main = Layer.mergeAll(
  BrowserHost.mount(App, initialProps, document.getElementById("app") ?? document.body),
  AppIcon,
  OfflineSupport,
  ReloadOnStaleChunk,
  TapSounds
).pipe(Layer.provide(SharedStores))

Layer.launch(Main).pipe(Effect.runFork)
