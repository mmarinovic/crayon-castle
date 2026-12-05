import { REGION } from "../engine/flood-fill.ts"
import { AppConfig } from "../config.ts"
import type { Point } from "../domain/coloring.ts"
import type { Paint } from "../engine/paint.ts"
import type { Texture } from "../engine/textures.ts"
import { Effect } from "effect"
import { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { Black } from "../constants/basic-colors.ts"

const Settings: CanvasRenderingContext2DSettings = { willReadFrequently: true }

export class PaintSurface {
  readonly canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #patterns = new Map<string, CanvasPattern>()
  readonly size: number
  readonly scale: number
  #dirty = true

  static open(canvas: HTMLCanvasElement): Effect.Effect<PaintSurface, CanvasContextUnavailable> {
    return context2d(canvas, Settings).pipe(Effect.map((ctx) => new PaintSurface(canvas, ctx)))
  }

  constructor(canvas: HTMLCanvasElement, context?: CanvasRenderingContext2D) {
    const ctx = context ?? canvas.getContext("2d", Settings)
    if (!ctx) {
      throw new CanvasContextUnavailable()
    }
    this.canvas = canvas
    this.#ctx = ctx
    this.size = canvas.width
    this.scale = canvas.width / AppConfig.canvasSize
  }

  snapshot(): ImageData {
    return this.#ctx.getImageData(0, 0, this.size, this.size)
  }

  restore(image: ImageData): void {
    this.#ctx.putImageData(image, 0, 0)
    this.#dirty = true
  }

  clear(): void {
    this.#ctx.clearRect(0, 0, this.size, this.size)
    this.#dirty = false
  }

  fillMask(mask: Uint8Array, paint: Paint): boolean {
    const image = this.snapshot()
    const d = image.data
    const size = this.size
    let changed = false
    if (paint.kind === "solid") {
      const c = paint.color
      for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
        if (!mask[i]) {
          continue
        }
        if (mask[i] === REGION && (d[j] !== c.r || d[j + 1] !== c.g || d[j + 2] !== c.b || d[j + 3] !== c.a)) {
          changed = true
        }
        d[j] = c.r
        d[j + 1] = c.g
        d[j + 2] = c.b
        d[j + 3] = c.a
      }
      if (!changed) {
        return false
      }
    } else if (paint.kind === "erase") {
      let painted = false
      for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
        if (!mask[i]) {
          continue
        }
        if (d[j + 3] !== 0) {
          painted = true
        }
        d[j + 3] = 0
      }
      if (!painted) {
        return false
      }
    } else {
      const t = paint.texture
      for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
        if (!mask[i]) {
          continue
        }
        const x = Math.floor((i % size) / this.scale),
          y = Math.floor(Math.floor(i / size) / this.scale)
        const s = ((y % t.height) * t.width + (x % t.width)) * 4
        const r = t.data[s] ?? 0
        const g = t.data[s + 1] ?? 0
        const b = t.data[s + 2] ?? 0
        const a = t.data[s + 3] ?? 0
        if (mask[i] === REGION && (d[j] !== r || d[j + 1] !== g || d[j + 2] !== b || d[j + 3] !== a)) {
          changed = true
        }
        d[j] = r
        d[j + 1] = g
        d[j + 2] = b
        d[j + 3] = a
      }
      if (!changed) {
        return false
      }
    }
    this.restore(image)
    return true
  }

  stroke(from: Point, to: Point, paint: Paint, width: number): void {
    const ctx = this.#ctx
    ctx.save()
    if (paint.kind === "erase") {
      ctx.globalCompositeOperation = "destination-out"
      ctx.strokeStyle = Black
    } else if (paint.kind === "solid") {
      const c = paint.color
      ctx.strokeStyle = `rgb(${c.r} ${c.g} ${c.b})`
    } else {
      const pattern = this.#pattern(paint.key, paint.texture)
      if (!pattern) {
        ctx.restore()
        return
      }
      ctx.strokeStyle = pattern
    }
    ctx.lineWidth = width
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x + 0.01, to.y)
    ctx.stroke()
    ctx.restore()
    this.#dirty = true
  }

  stamp(image: CanvasImageSource, at: Point, size: number): void {
    this.#ctx.drawImage(image, at.x - size / 2, at.y - size / 2, size, size)
    this.#dirty = true
  }

  isBlank(): boolean {
    if (!this.#dirty) {
      return true
    }
    const d = this.snapshot().data
    for (let i = 3; i < d.length; i += 4) {
      if (d[i]) {
        return false
      }
    }
    this.#dirty = false
    return true
  }

  toDataUrl(): string {
    return this.canvas.toDataURL("image/png")
  }

  draw(image: CanvasImageSource): void {
    this.clear()
    this.#ctx.drawImage(image, 0, 0, this.size, this.size)
    this.#dirty = true
  }

  #pattern(key: string, texture: Texture): CanvasPattern | null {
    const cached = this.#patterns.get(key)
    if (cached) {
      return cached
    }
    const tile = document.createElement("canvas")
    tile.width = texture.width
    tile.height = texture.height
    const context = tile.getContext("2d")
    if (!context) {
      return null
    }
    context.putImageData(new ImageData(texture.data, texture.width, texture.height), 0, 0)
    const pattern = this.#ctx.createPattern(tile, "repeat")
    if (!pattern) {
      return null
    }
    pattern.setTransform(new DOMMatrix().scale(this.scale))
    this.#patterns.set(key, pattern)
    return pattern
  }
}
