import { Context, Effect, Layer, Option, Ref, Schema } from "effect"
import type { Scope } from "effect"
import { BoardNotReady } from "../domain/errors.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { FlowerShapes, GardenTools } from "../engine/garden-brush.ts"
import { MarblingTools } from "../engine/marbling.ts"
import { CardShapes, SpinSpeeds } from "../engine/spin-art.ts"
import { BubbleWands } from "../engine/bubble-print.ts"
import { SplatterBrushes } from "../engine/splatter.ts"
import { StampShapes } from "../engine/stamp-prints.ts"
import { WatercolorBrushes } from "../engine/watercolor.ts"

export const GardenSettings = Schema.TaggedStruct("Garden", {
  tool: Schema.Literals(GardenTools),
  shape: Schema.Literals(FlowerShapes),
  ink: Schema.String
})
export type GardenSettings = typeof GardenSettings.Type

export const SpinDrops = ["drip", "splat"] as const
export type SpinDrop = (typeof SpinDrops)[number]

export const SpinSettings = Schema.TaggedStruct("Spin", {
  speed: Schema.Literals(SpinSpeeds),
  shape: Schema.Literals(CardShapes),
  drop: Schema.Literals(SpinDrops),
  ink: Schema.String,
  revealed: Schema.Boolean
})
export type SpinSettings = typeof SpinSettings.Type

export const MarblingSettings = Schema.TaggedStruct("Marbling", {
  tool: Schema.Literals(MarblingTools),
  colors: Schema.Array(Schema.String),
  paper: Schema.Boolean
})
export type MarblingSettings = typeof MarblingSettings.Type

export const BubbleSettings = Schema.TaggedStruct("Bubble", {
  wand: Schema.Literals(BubbleWands),
  ink: Schema.String,
  seed: Schema.Number
})
export type BubbleSettings = typeof BubbleSettings.Type

export const SplatterSettings = Schema.TaggedStruct("Splatter", {
  brush: Schema.Literals(SplatterBrushes),
  ink: Schema.String,
  seed: Schema.Number
})
export type SplatterSettings = typeof SplatterSettings.Type

export const StampSettings = Schema.TaggedStruct("Stamp", {
  shape: Schema.Literals(StampShapes),
  ink: Schema.String,
  dips: Schema.Number,
  seed: Schema.Number
})
export type StampSettings = typeof StampSettings.Type

export const WatercolorSettings = Schema.TaggedStruct("Watercolor", {
  brush: Schema.Literals(WatercolorBrushes),
  ink: Schema.String,
  seed: Schema.Number
})
export type WatercolorSettings = typeof WatercolorSettings.Type

export const ToySettings = Schema.Union([
  GardenSettings,
  SpinSettings,
  MarblingSettings,
  BubbleSettings,
  SplatterSettings,
  StampSettings,
  WatercolorSettings
])
export type ToySettings = typeof ToySettings.Type

export interface ToyState {
  readonly undoable: number
  readonly strokes: number
  readonly ready: boolean
}

export interface ToyOptions<S> {
  readonly host: HTMLElement
  readonly width: number
  readonly height: number
  readonly settings: S
  readonly onChange: (state: ToyState) => void
}

export interface PaintToy {
  configure(settings: ToySettings): void
  undo(): void
  clear(): void
  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable>
  destroy(): void
}

export class PaintToys extends Context.Service<
  PaintToys,
  {
    attach<T extends PaintToy>(
      make: () => T | Effect.Effect<T, CanvasContextUnavailable>
    ): Effect.Effect<T, CanvasContextUnavailable, Scope.Scope>
    configure(settings: ToySettings): Effect.Effect<void>
    readonly undo: Effect.Effect<void>
    readonly clear: Effect.Effect<void>
    readonly compose: Effect.Effect<HTMLCanvasElement, BoardNotReady | CanvasContextUnavailable>
  }
>()("paint/PaintToys") {
  static readonly layer = Layer.effect(
    PaintToys,
    Effect.gen(function* () {
      const current = yield* Ref.make(Option.none<PaintToy>())

      const withToy = <A>(use: (toy: PaintToy) => A): Effect.Effect<A, BoardNotReady> =>
        Ref.get(current).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new BoardNotReady()),
              onSome: (toy) => Effect.sync(() => use(toy))
            })
          )
        )

      const attach = <T extends PaintToy>(make: () => T | Effect.Effect<T, CanvasContextUnavailable>) =>
        Effect.acquireRelease(
          Effect.suspend(() => {
            const made = make()
            return Effect.isEffect(made) ? made : Effect.succeed(made)
          }),
          (toy) =>
            Ref.update(
              current,
              Option.filter((attached) => attached !== toy)
            ).pipe(Effect.andThen(Effect.sync(() => toy.destroy())))
        ).pipe(Effect.tap((toy) => Ref.set(current, Option.some<PaintToy>(toy))))

      return PaintToys.of({
        attach,
        configure: (settings) =>
          withToy((toy) => toy.configure(settings)).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        undo: withToy((toy) => toy.undo()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        clear: withToy((toy) => toy.clear()).pipe(Effect.catchTag("BoardNotReady", () => Effect.void)),
        compose: withToy((toy) => toy.compose()).pipe(Effect.flatten)
      })
    })
  )
}
