import { Context, Effect, Layer } from "effect"
import { SaveFailed } from "../domain/errors.ts"
import type { HostFeatures, InstallOutcome, InstallState, SaveFailureReason } from "../domain/host.ts"
import { claudeRuntime } from "../platform/claude.ts"

interface DownloadsCapability {
  save(request: { readonly filename: string; readonly data: Blob }): Promise<{ readonly status: "saved" | "delivered" }>
}

interface DesktopCapability {
  readonly install: {
    state(): Promise<InstallState>
    request(): Promise<InstallOutcome>
  }
  readonly app?: { readonly dock: { setIcon(pngDataUrl: string): Promise<void> } }
}

interface ClaudeRuntime {
  use(name: "downloads"): Promise<DownloadsCapability | null>
  use(name: "desktop"): Promise<DesktopCapability | null>
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>
}

type HostShape = {
  readonly features: Effect.Effect<HostFeatures>
  saveFile(filename: string, data: Blob): Effect.Effect<void, SaveFailed>
  print(imageUrl: string): Effect.Effect<void>
  readonly installState: Effect.Effect<InstallState>
  readonly requestInstall: Effect.Effect<InstallOutcome>
  readonly isInstalledApp: Effect.Effect<boolean>
  readonly isClaudeArtifact: Effect.Effect<boolean>
  setAppIcon(pngDataUrl: string): Effect.Effect<void>
}

const failureReason = (error: unknown): SaveFailureReason => {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined
  if (code === "declined") {
    return "declined"
  }
  if (code === "rate_limited") {
    return "busy"
  }
  return "unavailable"
}

const safely = <A>(capability: Promise<A | null>) => capability.catch(() => null)

const makeClaudeHost = (runtime: ClaudeRuntime): HostShape => {
  let resolved: { downloads: DownloadsCapability | null; desktop: DesktopCapability | null } | null = null
  const pending = Promise.all([safely(runtime.use("downloads")), safely(runtime.use("desktop"))]).then(
    ([downloads, desktop]) => (resolved = { downloads, desktop })
  )
  const capabilities = Effect.suspend(() => (resolved ? Effect.succeed(resolved) : Effect.promise(() => pending)))

  return {
    features: capabilities.pipe(Effect.map(({ downloads }) => ({ canSave: downloads !== null, canPrint: false }))),
    saveFile: (filename, data) =>
      capabilities.pipe(
        Effect.flatMap(({ downloads }) =>
          downloads
            ? Effect.tryPromise({
                try: () => downloads.save({ filename, data }),
                catch: (error) => new SaveFailed({ reason: failureReason(error) })
              })
            : Effect.fail(new SaveFailed({ reason: "unavailable" }))
        ),
        Effect.asVoid
      ),
    print: () => Effect.void,
    installState: capabilities.pipe(
      Effect.flatMap(({ desktop }) =>
        desktop
          ? Effect.promise(() => desktop.install.state().catch((): InstallState => "unavailable"))
          : Effect.succeed<InstallState>("unavailable")
      )
    ),
    requestInstall: capabilities.pipe(
      Effect.flatMap(({ desktop }) =>
        desktop
          ? Effect.promise(() => desktop.install.request().catch((): InstallOutcome => "failed"))
          : Effect.succeed<InstallOutcome>("unavailable")
      )
    ),
    isInstalledApp: capabilities.pipe(Effect.map(({ desktop }) => desktop?.app !== undefined)),
    isClaudeArtifact: Effect.succeed(true),
    setAppIcon: (pngDataUrl) =>
      capabilities.pipe(
        Effect.flatMap(({ desktop }) => {
          const app = desktop?.app
          return app ? Effect.promise(() => app.dock.setIcon(pngDataUrl).catch(() => undefined)) : Effect.void
        }),
        Effect.asVoid
      )
  }
}

const standalone = () => matchMedia("(display-mode: standalone)").matches

const isClaudeRuntime = (runtime: unknown): runtime is ClaudeRuntime =>
  typeof runtime === "object" && runtime !== null && "use" in runtime && typeof runtime.use === "function"

const isInstallPrompt = (event: Event): event is InstallPromptEvent => "prompt" in event && "userChoice" in event

const makeBrowserHost = (): HostShape => {
  let installPrompt: InstallPromptEvent | null = null
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault()
    if (isInstallPrompt(event)) {
      installPrompt = event
    }
  })

  return {
    features: Effect.succeed({ canSave: true, canPrint: true }),
    saveFile: (filename, data) =>
      Effect.sync(() => {
        const url = URL.createObjectURL(data)
        const link = document.createElement("a")
        link.href = url
        link.download = filename
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }),
    print: (imageUrl) =>
      Effect.sync(() => {
        const sheet = document.createElement("img")
        sheet.className = "hidden print:block w-full h-auto"
        sheet.src = imageUrl
        document.body.append(sheet)
        const cleanUp = () => sheet.remove()
        addEventListener("afterprint", cleanUp, { once: true })
        sheet.decode().then(() => print(), cleanUp)
      }),
    installState: Effect.sync(() => (standalone() ? "installed" : installPrompt ? "available" : "unavailable")),
    requestInstall: Effect.suspend(() => {
      const prompt = installPrompt
      if (!prompt) {
        return Effect.succeed<InstallOutcome>("unavailable")
      }
      installPrompt = null
      return Effect.promise(() =>
        prompt
          .prompt()
          .then(() => prompt.userChoice)
          .then(({ outcome }): InstallOutcome => (outcome === "accepted" ? "installed" : "cancelled"))
      )
    }),
    isInstalledApp: Effect.sync(standalone),
    isClaudeArtifact: Effect.succeed(false),
    setAppIcon: () => Effect.void
  }
}

export class Host extends Context.Service<Host, HostShape>()("platform/Host") {
  static readonly layer = Layer.sync(Host, () => {
    const runtime = claudeRuntime()
    return Host.of(isClaudeRuntime(runtime) ? makeClaudeHost(runtime) : makeBrowserHost())
  })

  static readonly layerOffline = Layer.succeed(
    Host,
    Host.of({
      features: Effect.succeed({ canSave: false, canPrint: false }),
      saveFile: () => Effect.fail(new SaveFailed({ reason: "unavailable" })),
      print: () => Effect.void,
      installState: Effect.succeed("unavailable"),
      requestInstall: Effect.succeed("unavailable"),
      isInstalledApp: Effect.succeed(false),
      isClaudeArtifact: Effect.succeed(false),
      setAppIcon: () => Effect.void
    })
  )
}
