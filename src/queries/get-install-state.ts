import { Query } from "@effect/ui"
import { AppConfig } from "../config.ts"
import { Effect } from "effect"
import { InstallState, InstallTag } from "../domain/host.ts"
import { Host } from "../services/host.ts"

export class GetInstallState extends Query.Service<GetInstallState>()("platform/GetInstallState", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: InstallState,
  tags: [InstallTag]
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return () => host.installState
    })
  )
}
