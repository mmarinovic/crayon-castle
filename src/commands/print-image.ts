import { Command } from "@effect/ui"
import { Effect, Schema } from "effect"
import { Host } from "../services/host.ts"

export class PrintImage extends Command.Service<PrintImage>()("shared/PrintImage", {
  args: { image: Schema.String }
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const host = yield* Host
      return ({ image }) => host.print(image).pipe(Effect.catchTag("ImageLoadFailed", () => Effect.void))
    })
  )
}
