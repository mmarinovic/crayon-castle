import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import type { Scope } from "effect"
import { untilPlaced } from "../board/fit-stage.ts"
import { MagicBrushPad } from "../board/magic-brush-pad.ts"
import type { MagicPadState } from "../board/magic-brush-pad.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { BrushIds, PaperIds } from "../engine/magic-brushes.ts"

export const MagicSettings = Schema.Struct({
  brush: Schema.Literals(BrushIds),
  ink: Schema.String,
  size: Schema.Number,
  paper: Schema.Literals(PaperIds)
})
export type MagicSettings = typeof MagicSettings.Type

export interface MagicAttachOptions {
  readonly host: HTMLElement
  readonly settings: MagicSettings
  readonly onChange: (state: MagicPadState) => void
}

export class MagicBrushPads extends Context.Service<
  MagicBrushPads,
  {
    attach(options: MagicAttachOptions): Effect.Effect<void, CanvasContextUnavailable, Scope.Scope>
    configure(settings: MagicSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    compose(square: boolean): Effect.Effect<HTMLCanvasElement, BoardNotReady | CanvasContextUnavailable>
  }
>()("paint/MagicBrushPads") {
  static readonly layer = Layer.effect(
    MagicBrushPads,
    Effect.gen(function* () {
      const current = yield* Ref.make(Option.none<MagicBrushPad>())

      const withPad = <A>(use: (pad: MagicBrushPad) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (pad) => Effect.sync(() => use(pad))
            })
          )
        )

      const attach = (options: MagicAttachOptions) =>
        Effect.acquireRelease(
          untilPlaced(options.host).pipe(
            Effect.andThen(
              MagicBrushPad.make({ host: options.host, settings: options.settings, onChange: options.onChange })
            )
          ),
          (pad) =>
            Ref.update(
              current,
              Option.filter((attached) => attached !== pad)
            ).pipe(Effect.andThen(Effect.sync(() => pad.destroy())))
        ).pipe(Effect.flatMap((pad) => Ref.set(current, Option.some(pad))))

      return MagicBrushPads.of({
        attach,
        configure: (settings) =>
          withPad((pad) => pad.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withPad((pad) => pad.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withPad((pad) => pad.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        compose: (square) => withPad((pad) => pad.compose(square)).pipe(Effect.flatten)
      })
    })
  )
}
