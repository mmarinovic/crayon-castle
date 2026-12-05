import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { AppConfig } from "../../../config.ts"
import { planNumbers } from "../../../engine/color-by-number.ts"
import { PictureAreas } from "../../../services/picture-areas.ts"
import { ColorByNumberMessage, WrongTap } from "../color-by-number-message.ts"
import { NumberBoard } from "../../../board/color-by-number-board.ts"
import { PictureId } from "../../../domain/ids.ts"

type BoardSignal =
  | {
      readonly _tag: "Loaded"
      readonly palette: ReadonlyArray<string>
      readonly numbers: ReadonlyArray<number | null>
    }
  | { readonly _tag: "Failed" }
  | { readonly _tag: "Tapped"; readonly area: number }
  | { readonly _tag: "Composed"; readonly image: string }

const AttachNumberBoard = Mount.makeStream(
  "AttachNumberBoard",
  {
    args: {
      pictureId: PictureId,
      filled: Schema.Array(Schema.Number),
      picked: Schema.NullOr(Schema.Number),
      wrong: Schema.NullOr(WrongTap)
    }
  },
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
        const { layout, colors } = loaded.value
        const plan = planNumbers(
          colors.map((color, id) => ({ color, pixels: layout.pixels[id] ?? 0, radius: layout.radii[id] ?? 0 })),
          AppConfig.colorByNumber
        )
        const board = yield* Effect.acquireRelease(
          Effect.sync(() => new NumberBoard(node, loaded.value, plan, (area) => signal({ _tag: "Tapped", area }))),
          (board) => Effect.sync(() => board.destroy())
        )
        let composed = false
        yield* Stream.runForEach(changes, (args) =>
          Effect.sync(() => {
            board.update(args)
            if (!composed && board.numberedCount > 0 && args.filled.length >= board.numberedCount) {
              composed = true
              void board.compose(AppConfig.gallery.imageSize).then(
                (image) => signal({ _tag: "Composed", image }),
                () => undefined
              )
            }
          })
        ).pipe(Effect.forkScoped)
        signal({ _tag: "Loaded", palette: plan.palette, numbers: plan.numbers })
      })
    )
)

const toMessage = (signal: BoardSignal): ColorByNumberMessage => {
  switch (signal._tag) {
    case "Loaded":
      return ColorByNumberMessage.CompletedLoadAreas({ palette: signal.palette, numbers: signal.numbers })
    case "Failed":
      return ColorByNumberMessage.FailedLoadAreas()
    case "Tapped":
      return ColorByNumberMessage.TappedArea({ area: signal.area })
    case "Composed":
      return ColorByNumberMessage.CompletedComposePicture({ image: signal.image })
  }
}

export const NumberCanvas = (
  h: Html.H<ColorByNumberMessage>,
  options: {
    readonly pictureId: PictureId
    readonly filled: ReadonlyArray<number>
    readonly picked: number | null
    readonly wrong: WrongTap | null
    readonly label: string
  }
) =>
  h.div
    .key(`board-${options.pictureId}`)
    .class(
      "relative w-[min(100cqw-8px,100cqh-8px)] aspect-square overflow-hidden border-3 border-ink rounded-3xl bg-white shadow-hard-6 touch-manipulation select-none cursor-pointer @container"
    )
    .attr("data-board", "")
    .attr("role", "img")
    .attr("aria-label", options.label)
    .onMount(
      AttachNumberBoard({
        pictureId: options.pictureId,
        filled: options.filled,
        picked: options.picked,
        wrong: options.wrong
      }).pipe(Mount.map(toMessage))
    )
