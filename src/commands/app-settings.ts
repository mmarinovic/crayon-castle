import { Command } from "@effect/ui"
import { Effect } from "effect"
import { InstallTag } from "../domain/host.ts"
import { Host } from "../services/host.ts"
import { KeyValueStore } from "../services/key-value-store.ts"

export class ClearSavedData extends Command.Service<ClearSavedData>()("app/ClearSavedData", {
  args: {}
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const store = yield* KeyValueStore
      return () =>
        store.clear.pipe(
          Effect.catchTag("StorageUnavailable", () => Effect.void),
          Effect.andThen(Effect.sync(() => location.reload()))
        )
    })
  )
}

export class RequestInstall extends Command.Service<RequestInstall>()("app/RequestInstall", {
  invalidates: () => [InstallTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return () => host.requestInstall.pipe(Effect.asVoid)
    })
  )
}
