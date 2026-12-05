import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import type { Scope } from "effect"
import { FreeStage, pinStage, SquareStage, untilPlaced } from "../board/fit-stage.ts"
import { SquigglePad } from "../board/squiggle-pad.ts"
import type { SquiggleState } from "../board/squiggle-pad.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"

const SquigglePoint = Schema.Struct({ x: Schema.Number, y: Schema.Number })

const SquiggleOfferSchema = Schema.Struct({
  key: Schema.Number,
  ink: Schema.String,
  points: Schema.Array(SquigglePoint)
})

export const SquiggleSettings = Schema.Struct({
  ink: Schema.String,
  brushSize: Schema.Number,
  drawing: Schema.Boolean,
  square: Schema.Boolean,
  offer: Schema.NullOr(SquiggleOfferSchema)
})
export type SquiggleSettings = typeof SquiggleSettings.Type

export interface SquiggleAttachOptions {
  readonly host: HTMLElement
  readonly settings: SquiggleSettings
  readonly onChange: (state: SquiggleState) => void
}

export class SquigglePads extends Context.Service<
  SquigglePads,
  {
    attach(options: SquiggleAttachOptions): Effect.Effect<void, CanvasContextUnavailable, Scope.Scope>
    configure(settings: SquiggleSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    readonly keep: Effect.Effect<void>
    readonly wipe: Effect.Effect<void>
    readonly compose: Effect.Effect<HTMLCanvasElement, BoardNotReady | CanvasContextUnavailable>
  }
>()("draw/SquigglePads") {
  static readonly layer = Layer.effect(
    SquigglePads,
    Effect.gen(function* () {
      const current = yield* Ref.make(Option.none<SquigglePad>())

      const withPad = <A>(use: (pad: SquigglePad) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (pad) => Effect.sync(() => use(pad))
            })
          )
        )

      const attach = (options: SquiggleAttachOptions) =>
        Effect.acquireRelease(
          untilPlaced(options.host).pipe(
            Effect.andThen(() => {
              const { width, height } = pinStage(options.host, options.settings.square ? SquareStage : FreeStage)
              return SquigglePad.make({
                host: options.host,
                width,
                height,
                settings: options.settings,
                onChange: options.onChange
              })
            })
          ),
          (pad) =>
            Ref.update(
              current,
              Option.filter((attached) => attached !== pad)
            ).pipe(Effect.andThen(Effect.sync(() => pad.destroy())))
        ).pipe(Effect.flatMap((pad) => Ref.set(current, Option.some(pad))))

      return SquigglePads.of({
        attach,
        configure: (settings) =>
          withPad((pad) => pad.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withPad((pad) => pad.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withPad((pad) => pad.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        keep: withPad((pad) => pad.keep()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        wipe: withPad((pad) => pad.wipe()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        compose: withPad((pad) => pad.compose()).pipe(Effect.flatten)
      })
    })
  )
}
