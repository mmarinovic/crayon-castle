import { REGION } from "../engine/flood-fill.ts"
import { AppConfig } from "../config.ts"
import type { Point } from "../domain/coloring.ts"
import type { Paint } from "../engine/paint.ts"
import type { Texture } from "../engine/textures.ts"

export class PaintSurface {
  readonly canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #patterns = new Map<string, CanvasPattern>()
  readonly size: number
  readonly scale: number

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) {
      throw new Error("Canvas 2D is not available")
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
  }

  clear(): void {
    this.#ctx.clearRect(0, 0, this.size, this.size)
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
        if (
          mask[i] === REGION &&
          (d[j] !== t.data[s] || d[j + 1] !== t.data[s + 1] || d[j + 2] !== t.data[s + 2] || d[j + 3] !== t.data[s + 3])
        ) {
          changed = true
        }
        d[j] = t.data[s]!
        d[j + 1] = t.data[s + 1]!
        d[j + 2] = t.data[s + 2]!
        d[j + 3] = t.data[s + 3]!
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
      ctx.strokeStyle = "#000"
    } else if (paint.kind === "solid") {
      const c = paint.color
      ctx.strokeStyle = `rgb(${c.r} ${c.g} ${c.b})`
    } else {
      ctx.strokeStyle = this.#pattern(paint.key, paint.texture)
    }
    ctx.lineWidth = width
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x + 0.01, to.y)
    ctx.stroke()
    ctx.restore()
  }

  stamp(image: CanvasImageSource, at: Point, size: number): void {
    this.#ctx.drawImage(image, at.x - size / 2, at.y - size / 2, size, size)
  }

  isBlank(): boolean {
    const d = this.snapshot().data
    for (let i = 3; i < d.length; i += 64) {
      if (d[i]) {
        return false
      }
    }
    return true
  }

  toDataUrl(): string {
    return this.canvas.toDataURL("image/png")
  }

  draw(image: CanvasImageSource): void {
    this.clear()
    this.#ctx.drawImage(image, 0, 0, this.size, this.size)
  }

  #pattern(key: string, texture: Texture): CanvasPattern {
    let p = this.#patterns.get(key)
    if (!p) {
      const tile = document.createElement("canvas")
      tile.width = texture.width
      tile.height = texture.height
      tile.getContext("2d")!.putImageData(new ImageData(texture.data, texture.width, texture.height), 0, 0)
      p = this.#ctx.createPattern(tile, "repeat")!
      p.setTransform(new DOMMatrix().scale(this.scale))
      this.#patterns.set(key, p)
    }
    return p
  }
}
