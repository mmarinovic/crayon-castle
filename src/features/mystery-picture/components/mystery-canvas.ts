import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../../config.ts"
import { renderLineArt } from "../../../board/line-art.ts"
import { PictureAreas } from "../../../services/picture-areas.ts"
import { MysteryPictureMessage } from "../mystery-picture-message.ts"
import { MysteryBoard } from "../../../board/mystery-picture-board.ts"
import { PictureId } from "../../../domain/ids.ts"
import { clamp } from "../../../engine/geometry.ts"

type BoardSignal =
  | { readonly _tag: "Loaded"; readonly pieces: number }
  | { readonly _tag: "Failed" }
  | { readonly _tag: "Tapped"; readonly piece: number }

const coverSize = (node: HTMLElement, least: number): number =>
  Math.round(clamp(node.clientWidth * (globalThis.devicePixelRatio || 1), least, AppConfig.canvasMaxSize))

const AttachMysteryBoard = Mount.makeStream(
  "AttachMysteryBoard",
  { args: { pictureId: PictureId, revealed: Schema.Array(Schema.Number), solved: Schema.Boolean } },
  (node: HTMLElement, { pictureId }, changes) =>
    Stream.callback<BoardSignal, never, PictureAreas>(
      Effect.fnUntraced(function* (queue) {
        const areas = yield* PictureAreas
        const signal = (value: BoardSignal) => Queue.offerUnsafe(queue, value)
        const loaded = yield* areas.load(pictureId).pipe(Effect.option)
        if (loaded._tag === "None") {
          signal({ _tag: "Failed" })
          return
        }
        const lines = yield* renderLineArt(loaded.value.picture, coverSize(node, loaded.value.layout.size)).pipe(
          Effect.option
        )
        if (lines._tag === "None") {
          signal({ _tag: "Failed" })
          return
        }
        const wall = lines.value.layer.wall
        const board = yield* Effect.acquireRelease(
          Effect.sync(() => new MysteryBoard(node, loaded.value, wall, (piece) => signal({ _tag: "Tapped", piece }))),
          (board) => Effect.sync(() => board.destroy())
        )
        yield* Stream.runForEach(changes, (args) => Effect.sync(() => board.update(args))).pipe(Effect.forkScoped)
        signal({ _tag: "Loaded", pieces: board.tappable.length })
      })
    )
)

const toMessage = (signal: BoardSignal): MysteryPictureMessage => {
  switch (signal._tag) {
    case "Loaded":
      return MysteryPictureMessage.CompletedLoadPieces({ pieces: signal.pieces })
    case "Failed":
      return MysteryPictureMessage.FailedLoadPieces()
    case "Tapped":
      return MysteryPictureMessage.TappedPiece({ piece: signal.piece })
  }
}

export const MysteryCanvas = (
  h: Html.H<MysteryPictureMessage>,
  options: {
    readonly pictureId: PictureId
    readonly revealed: ReadonlyArray<number>
    readonly solved: boolean
    readonly label: string
  }
) =>
  h.div
    .key(`board-${options.pictureId}`)
    .class(
      "relative w-[min(100cqw-8px,100cqh-8px)] aspect-square overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-manipulation select-none cursor-pointer"
    )
    .attr("data-board", "")
    .attr("role", "img")
    .attr("aria-label", options.label)
    .onMount(
      AttachMysteryBoard({
        pictureId: options.pictureId,
        revealed: options.revealed,
        solved: options.solved
      }).pipe(Mount.map(toMessage))
    )
