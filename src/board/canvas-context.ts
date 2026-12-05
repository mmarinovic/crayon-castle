import { Effect } from "effect"
import { CanvasContextUnavailable } from "../domain/errors.ts"

export const context2d = (
  canvas: HTMLCanvasElement,
  settings?: CanvasRenderingContext2DSettings
): Effect.Effect<CanvasRenderingContext2D, CanvasContextUnavailable> =>
  Effect.suspend(() => {
    const context = canvas.getContext("2d", settings)
    return context ? Effect.succeed(context) : Effect.fail(new CanvasContextUnavailable())
  })
