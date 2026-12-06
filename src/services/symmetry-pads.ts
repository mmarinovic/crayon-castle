import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import type { Scope } from "effect"
import { FreeStage, pinStage, SquareStage, untilPlaced } from "../board/fit-stage.ts"
import { SymmetryPad } from "../board/symmetry-pad.ts"
import type { PadState } from "../board/symmetry-pad.ts"
import { ScratchBackdrops } from "../constants/symmetry-drawing.ts"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { MirrorAxes } from "../engine/symmetry-drawing.ts"

export const PadSettings = Schema.Union([
  Schema.TaggedStruct("Mirror", {
    axis: Schema.Literals(MirrorAxes),
    ink: Schema.String,
    brushSize: Schema.Number
  }),
  Schema.TaggedStruct("Free", {
    ink: Schema.String,
    brushSize: Schema.Number
  }),
  Schema.TaggedStruct("Kaleidoscope", {
    slices: Schema.Number,
    ink: Schema.String,
    rainbow: Schema.Boolean,
    brushSize: Schema.Number
  }),
  Schema.TaggedStruct("Scratch", {
    backdrop: Schema.Literals(ScratchBackdrops),
    tipSize: Schema.Number
  })
])
export type PadSettings = typeof PadSettings.Type

export interface PadAttachOptions {
  readonly host: HTMLElement
  readonly settings: PadSettings
  readonly onChange: (state: PadState) => void
}

export class SymmetryPads extends Context.Service<
  SymmetryPads,
  {
    attach(options: PadAttachOptions): Effect.Effect<void, CanvasContextUnavailable, Scope.Scope>
    configure(settings: PadSettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    readonly revealAll: Effect.Effect<void>
    readonly compose: Effect.Effect<HTMLCanvasElement, BoardNotReady | CanvasContextUnavailable>
  }
>()("draw/SymmetryPads") {
  static readonly layer = Layer.effect(
    SymmetryPads,
    Effect.gen(function* () {
      const current = yield* Ref.make(Option.none<SymmetryPad>())

      const withPad = <A>(use: (pad: SymmetryPad) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (pad) => Effect.sync(() => use(pad))
            })
          )
        )

      const attach = (options: PadAttachOptions) =>
        Effect.acquireRelease(
          untilPlaced(options.host).pipe(
            Effect.andThen(() => {
              const { width, height } = pinStage(
                options.host,
                options.settings._tag === "Kaleidoscope" ? SquareStage : FreeStage
              )
              return SymmetryPad.make({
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

      return SymmetryPads.of({
        attach,
        configure: (settings) =>
          withPad((pad) => pad.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withPad((pad) => pad.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withPad((pad) => pad.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        revealAll: withPad((pad) => pad.revealAll()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        compose: withPad((pad) => pad.compose()).pipe(Effect.flatten)
      })
    })
  )
}
