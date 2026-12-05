import { Command } from "@effect/ui"
import { Effect, Layer } from "effect"
import { Celebration } from "../services/celebration.ts"

export class Celebrate extends Command.Service<Celebrate>()("feedback/Celebrate", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const celebration = yield* Celebration
      return () => celebration.confetti
    })
  )
}

export class CelebrateBoard extends Command.Service<CelebrateBoard>()("feedback/CelebrateBoard", {}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const celebration = yield* Celebration
      return () =>
        Effect.suspend(() => celebration.reveal(document.querySelector("[data-board]"))).pipe(
          Effect.andThen(celebration.confetti)
        )
    })
  )
}

export const CelebrateLayer = Layer.mergeAll(Celebrate.layer, CelebrateBoard.layer)
