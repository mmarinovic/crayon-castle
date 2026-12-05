import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { ToolSettings } from "../../../domain/coloring.ts"
import type { BoardChange } from "../../../domain/coloring.ts"
import { Boards } from "../../../services/boards.ts"
import { StudioMessage } from "../studio-message.ts"
import type { Text } from "../../../i18n/text.ts"
import { PictureId } from "../../../domain/ids.ts"

type BoardSignal =
  | { readonly _tag: "Attached" }
  | { readonly _tag: "Failed" }
  | { readonly _tag: "Changed"; readonly change: BoardChange }

const AttachBoard = Mount.makeStream(
  "AttachBoard",
  { args: { pictureId: PictureId, settings: ToolSettings, zoomOutLabel: Schema.String } },
  (node: HTMLElement, { pictureId, settings, zoomOutLabel }, changes) =>
    Stream.callback<BoardSignal, never, Boards>(
      Effect.fnUntraced(function* (queue) {
        const boards = yield* Boards
        const signal = (value: BoardSignal) => Queue.offerUnsafe(queue, value)
        yield* boards
          .attach({
            host: node,
            pictureId,
            settings,
            zoomOutLabel,
            onChange: (change) => signal({ _tag: "Changed", change })
          })
          .pipe(
            Effect.match({
              onSuccess: () => signal({ _tag: "Attached" }),
              onFailure: () => signal({ _tag: "Failed" })
            })
          )
        yield* Stream.runForEach(changes, (args) => boards.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

const toMessage = (signal: BoardSignal): StudioMessage => {
  switch (signal._tag) {
    case "Attached":
      return StudioMessage.CompletedAttachBoard()
    case "Failed":
      return StudioMessage.FailedAttachBoard()
    case "Changed":
      return StudioMessage.ChangedBoard({ change: signal.change })
  }
}

export const BoardCanvas = (
  h: Html.H<StudioMessage>,
  options: { readonly pictureId: PictureId; readonly settings: ToolSettings },
  text: Text
) =>
  h.div
    .class(
      "relative w-[min(100cqw-10px,100cqh-10px)] aspect-square max-w-full overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-none cursor-crosshair"
    )
    .attr("data-board", "")
    .attr("role", "img")
    .attr("aria-label", text.strings.ui.coloringPage)
    .onMount(
      AttachBoard({
        pictureId: options.pictureId,
        settings: options.settings,
        zoomOutLabel: text.strings.ui.zoomOut
      }).pipe(Mount.map(toMessage))
    )
