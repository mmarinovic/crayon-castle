import { Query } from "@effect/ui"
import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { HostFeatures } from "../domain/host.ts"
import { Host } from "../services/host.ts"

export const NoHostFeatures: HostFeatures = { canSave: false, canPrint: false }

export class GetHostFeatures extends Query.Service<GetHostFeatures>()("platform/GetHostFeatures", {
  staleTime: AppConfig.queryStaleTimeMs,
  success: HostFeatures
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return () => host.features
    })
  )
}
