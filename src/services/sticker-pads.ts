import { Context, Effect, Layer, Option, Ref } from "effect"
import type { Scope } from "effect"
import { Stickers } from "../constants/stickers.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable, ImageLoadFailed } from "../domain/errors.ts"
import { StickerPad } from "../board/sticker-pad.ts"
import type { PadSettings, PadState } from "../board/sticker-pad.ts"
import { loadImage } from "../platform/images.ts"

export interface AttachPadOptions {
  readonly host: HTMLElement
  readonly settings: PadSettings
  readonly label: string
  readonly onChange: (state: PadState, placed: "stroke" | "part" | "reset") => void
}

export class StickerPads extends Context.Service<
  StickerPads,
  {
    attach(options: AttachPadOptions): Effect.Effect<void, ImageLoadFailed | CanvasContextUnavailable, Scope.Scope>
    configure(settings: PadSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    readonly drawing: Effect.Effect<ImageData, BoardNotReady>
  }
>()("stickers/StickerPads") {
  static readonly layer = Layer.effect(
    StickerPads,
    Effect.gen(function* () {
      const current = yield* Ref.make(Option.none<StickerPad>())
      const parts = yield* Effect.cached(
        Effect.forEach(
          Stickers,
          (sticker) => loadImage(sticker.url).pipe(Effect.map((image) => [sticker.id, image] as const)),
          { concurrency: "unbounded" }
        ).pipe(Effect.map((entries) => new Map(entries)))
      )

      const withPad = <A>(use: (pad: StickerPad) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (pad) => Effect.sync(() => use(pad))
            })
          )
        )

      const attach = (options: AttachPadOptions) =>
        Effect.gen(function* () {
          const images = yield* parts
          const pad = yield* Effect.acquireRelease(
            StickerPad.make({
              host: options.host,
              settings: options.settings,
              parts: images,
              label: options.label,
              onChange: options.onChange
            }),
            (pad) =>
              Ref.update(
                current,
                Option.filter((attached) => attached !== pad)
              ).pipe(Effect.andThen(Effect.sync(() => pad.destroy())))
          )
          yield* Ref.set(current, Option.some(pad))
        })

      return StickerPads.of({
        attach,
        configure: (settings) =>
          withPad((pad) => pad.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withPad((pad) => pad.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withPad((pad) => pad.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        drawing: withPad((pad) => pad.snapshot())
      })
    })
  )
}
