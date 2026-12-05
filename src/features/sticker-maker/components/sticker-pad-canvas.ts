import { Mount } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import { Icon } from "../../../components/icon.ts"
import type { Text } from "../../../i18n/text.ts"
import { StickerPads } from "../../../services/sticker-pads.ts"
import { PadSettingsSchema, StickerMakerMessage } from "../sticker-maker-message.ts"
import type { PadPlacement } from "../sticker-maker-message.ts"

type PadSignal =
  | { readonly _tag: "Failed" }
  | {
      readonly _tag: "Changed"
      readonly blank: boolean
      readonly canUndo: boolean
      readonly placed: typeof PadPlacement.Type
    }

const AttachStickerPad = Mount.makeStream(
  "AttachStickerPad",
  { args: { settings: PadSettingsSchema, label: Schema.String } },
  (node: HTMLElement, { settings, label }, changes) =>
    Stream.callback<PadSignal, never, StickerPads>(
      Effect.fnUntraced(function* (queue) {
        const pads = yield* StickerPads
        const signal = (value: PadSignal) => Queue.offerUnsafe(queue, value)
        yield* pads
          .attach({
            host: node,
            settings,
            label,
            onChange: (state, placed) => signal({ _tag: "Changed", ...state, placed })
          })
          .pipe(
            Effect.match({
              onSuccess: () => undefined,
              onFailure: () => signal({ _tag: "Failed" })
            })
          )
        yield* Stream.runForEach(changes, (args) => pads.configure(args.settings)).pipe(Effect.forkScoped)
      })
    )
)

const toMessage = (signal: PadSignal): StickerMakerMessage => {
  switch (signal._tag) {
    case "Failed":
      return StickerMakerMessage.FailedAttachPad()
    case "Changed":
      return StickerMakerMessage.ChangedPad({ blank: signal.blank, canUndo: signal.canUndo, placed: signal.placed })
  }
}

export const checker =
  "bg-white bg-[repeating-conic-gradient(var(--color-snow)_0_25%,var(--color-white)_0_50%)] bg-size-[36px_36px]"

export interface StickerPadCanvasOptions {
  readonly settings: typeof PadSettingsSchema.Type
  readonly padKey: number
  readonly blank: boolean
  readonly notice: string | null
}

export const StickerPadCanvas = (h: Html.H<StickerMakerMessage>, options: StickerPadCanvasOptions, text: Text) =>
  h.div.class("relative w-[min(100cqw-8px,100cqh-8px)] aspect-square max-w-full").children(
    h.div
      .key(`pad-${options.padKey}`)
      .class(
        "size-full overflow-hidden border-3 border-ink rounded-4xl shadow-hard-6 touch-none cursor-crosshair",
        checker
      )
      .onMount(
        AttachStickerPad({ settings: options.settings, label: text.strings.games["sticker-maker"].pad }).pipe(
          Mount.map(toMessage)
        )
      ),
    options.blank &&
      h.div
        .class(
          "absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 pointer-events-none text-center text-muted"
        )
        .attr("aria-hidden", "true")
        .children(
          h.span
            .class(
              "grid place-items-center size-20 border-3 border-dashed border-muted rounded-full motion-safe:animate-bounce"
            )
            .children(Icon(h, "brush", "size-10")),
          h.span
            .class("max-w-[24ch] font-display text-[clamp(1rem,3.4cqmin,1.4rem)] leading-tight text-balance")
            .children(text.strings.games["sticker-maker"].intro)
        ),
    options.notice !== null &&
      h.p
        .key(options.notice)
        .class(
          "absolute top-3 left-1/2 -translate-x-1/2 w-max max-w-[90%] m-0 px-4 py-2 border-3 border-ink rounded-2xl bg-butter shadow-hard-3 text-center text-[1rem] leading-tight motion-safe:animate-swirl"
        )
        .attr("role", "status")
        .children(options.notice)
  )
