import { Effect } from "effect"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import type { PaintSurface } from "./paint-surface.ts"
import { White } from "../constants/basic-colors.ts"

export interface Layers {
  readonly paint: PaintSurface
  readonly lines: HTMLCanvasElement
  readonly ink: PaintSurface
  readonly stickers: PaintSurface
}

export type Snapshot = ReadonlyArray<{ readonly surface: PaintSurface; readonly image: ImageData }>

export const snapshotOf = (...surfaces: Array<PaintSurface>): Snapshot =>
  surfaces.map((surface) => ({ surface, image: surface.snapshot() }))

export function restoreSnapshot(s: Snapshot): void {
  for (const part of s) {
    part.surface.restore(part.image)
  }
}

export const compose = (layers: Layers, size: number): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const out = document.createElement("canvas")
    out.width = out.height = size
    const ctx = yield* context2d(out)
    ctx.fillStyle = White
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(layers.paint.canvas, 0, 0, size, size)
    ctx.drawImage(layers.lines, 0, 0, size, size)
    ctx.drawImage(layers.ink.canvas, 0, 0, size, size)
    ctx.drawImage(layers.stickers.canvas, 0, 0, size, size)
    return out
  })
