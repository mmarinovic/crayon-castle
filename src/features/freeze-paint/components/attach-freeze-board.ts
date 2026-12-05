import { Mount } from "@effect/ui"
import { Effect, Queue, Schema, Stream } from "effect"
import { FreeStage, pinStage, untilPlaced } from "../../../board/fit-stage.ts"
import { FreezeCues } from "../../../engine/freeze-paint.ts"
import { PaintToys } from "../../../services/paint-toys.ts"
import { FreezeBoard } from "../../../board/freeze-board.ts"
import type { FreezeBoardEvent } from "../../../board/freeze-board.ts"

export const FreezeSettings = Schema.Struct({
  ink: Schema.String,
  cue: Schema.NullOr(Schema.Literals(FreezeCues)),
  patches: Schema.Boolean,
  seed: Schema.Number,
  sparkles: Schema.Number,
  graceMs: Schema.Number
})
export type FreezeSettings = typeof FreezeSettings.Type

export const AttachFreezeBoard = Mount.makeStream(
  "AttachFreezeBoard",
  { args: { settings: FreezeSettings } },
  (node: HTMLElement, { settings }, changes) =>
    Stream.callback<FreezeBoardEvent, never, PaintToys>(
      Effect.fnUntraced(function* (queue) {
        const toys = yield* PaintToys
        yield* untilPlaced(node)
        const attached = yield* toys
          .attach(() => {
            const { width, height } = pinStage(node, FreeStage)
            return FreezeBoard.make({
              host: node,
              width,
              height,
              setup: settings,
              onEvent: (event) => Queue.offerUnsafe(queue, event)
            })
          })
          .pipe(Effect.orDie)
        yield* Stream.runForEach(changes, (args) => Effect.sync(() => attached.setup(args.settings))).pipe(
          Effect.forkScoped
        )
      })
    )
)
