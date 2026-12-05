import { Effect } from "effect"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { PaintSurface } from "./paint-surface.ts"
import { AppConfig } from "../config.ts"
import type { Ink, Point } from "../domain/coloring.ts"
import { History } from "../engine/history.ts"
import { resolvePaint } from "../engine/paint.ts"

export interface PadSettings {
  readonly tool: "draw" | "parts"
  readonly ink: Ink
  readonly brushSize: number
  readonly part: string
}

export interface PadState {
  readonly blank: boolean
  readonly canUndo: boolean
}

export interface StickerPadOptions {
  readonly host: HTMLElement
  readonly settings: PadSettings
  readonly parts: ReadonlyMap<string, HTMLImageElement>
  readonly label: string
  readonly onChange: (state: PadState, placed: "stroke" | "part" | "reset") => void
}

export class StickerPad {
  readonly #surface: PaintSurface
  readonly #history = new History<ImageData>(AppConfig.stickerMaker.undoLimit)
  readonly #listeners = new AbortController()
  readonly #options: StickerPadOptions
  #settings: PadSettings
  #pointer: number | null = null
  #before: ImageData | null = null
  #last: Point | null = null

  static make(options: StickerPadOptions): Effect.Effect<StickerPad, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const size = AppConfig.stickerMaker.padSize
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = size
      canvas.className = "block size-full touch-none"
      canvas.setAttribute("role", "img")
      canvas.setAttribute("aria-label", options.label)
      const surface = yield* PaintSurface.open(canvas)
      return new StickerPad(options, surface)
    })
  }

  private constructor(options: StickerPadOptions, surface: PaintSurface) {
    this.#options = options
    this.#settings = options.settings
    const canvas = surface.canvas
    options.host.replaceChildren(canvas)
    this.#surface = surface
    const signal = this.#listeners.signal
    canvas.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    canvas.addEventListener("pointermove", (event) => this.#move(event), { signal })
    canvas.addEventListener("pointerup", (event) => this.#up(event, false), { signal })
    canvas.addEventListener("pointercancel", (event) => this.#up(event, true), { signal })
  }

  configure(settings: PadSettings): void {
    this.#settings = settings
  }

  undo(): void {
    const previous = this.#history.pop()
    if (previous) {
      this.#surface.restore(previous)
      this.#report("reset")
    }
  }

  clear(): void {
    if (this.#surface.isBlank()) {
      return
    }
    this.#history.push(this.#surface.snapshot())
    this.#surface.clear()
    this.#report("reset")
  }

  snapshot(): ImageData {
    return this.#surface.snapshot()
  }

  destroy(): void {
    this.#listeners.abort()
    this.#options.host.replaceChildren()
  }

  #report(placed: "stroke" | "part" | "reset"): void {
    this.#options.onChange({ blank: this.#surface.isBlank(), canUndo: this.#history.size > 0 }, placed)
  }

  #at(event: PointerEvent): Point {
    const rect = this.#surface.canvas.getBoundingClientRect()
    const size = this.#surface.size
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * size,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * size
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null) {
      return
    }
    event.preventDefault()
    this.#pointer = event.pointerId
    this.#surface.canvas.setPointerCapture?.(event.pointerId)
    const at = this.#at(event)
    this.#before = this.#surface.snapshot()
    this.#last = at
    this.#paint(at, at)
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer || !this.#last) {
      return
    }
    const at = this.#at(event)
    this.#paint(this.#last, at)
    this.#last = at
  }

  #up(event: PointerEvent, cancelled: boolean): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    if (this.#before) {
      if (cancelled) {
        this.#surface.restore(this.#before)
      } else {
        this.#history.push(this.#before)
        this.#report(this.#settings.tool === "parts" ? "part" : "stroke")
      }
    }
    this.#before = null
    this.#last = null
  }

  #paint(from: Point, to: Point): void {
    const settings = this.#settings
    const scale = this.#surface.size / AppConfig.canvasSize
    if (settings.tool === "parts") {
      const image = this.#options.parts.get(settings.part)
      if (image && this.#before) {
        this.#surface.restore(this.#before)
        this.#surface.stamp(image, to, AppConfig.stickerMaker.partSize * scale)
      }
      return
    }
    this.#surface.stroke(from, to, resolvePaint(settings.ink, "plain"), settings.brushSize * scale * 1.4)
  }
}
