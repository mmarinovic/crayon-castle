import type { PaintSurface } from "./paint-surface.ts"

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

export function compose(layers: Layers, size: number): HTMLCanvasElement {
  const out = document.createElement("canvas")
  out.width = out.height = size
  const ctx = out.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(layers.paint.canvas, 0, 0, size, size)
  ctx.drawImage(layers.lines, 0, 0, size, size)
  ctx.drawImage(layers.ink.canvas, 0, 0, size, size)
  ctx.drawImage(layers.stickers.canvas, 0, 0, size, size)
  return out
}

export const canvasToBlob = (canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export the picture"))), type, quality)
  })
