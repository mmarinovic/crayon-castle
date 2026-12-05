import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { SquiggleCaption, SquigglePaper } from "../constants/squiggle-together.ts"
import { pointsUpTo } from "../engine/squiggle-together.ts"
import { historyLimit } from "../engine/history.ts"
import type { Point } from "../engine/geometry.ts"
import { distance } from "../engine/geometry.ts"
import { pathLength } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"

export interface SquiggleOffer {
  readonly key: number
  readonly ink: string
  readonly points: ReadonlyArray<Point>
}

export interface SquiggleSettings {
  readonly ink: string
  readonly brushSize: number
  readonly drawing: boolean
  readonly offer: SquiggleOffer | null
}

export interface SquiggleState {
  readonly undoable: number
  readonly strokes: number
}

export interface SquigglePadOptions {
  readonly host: HTMLElement
  readonly width: number
  readonly height: number
  readonly settings: SquiggleSettings
  readonly onChange: (state: SquiggleState) => void
}

const config = AppConfig.squiggleTogether

const context = (canvas: HTMLCanvasElement): Effect.Effect<CanvasRenderingContext2D, CanvasContextUnavailable> =>
  context2d(canvas, { willReadFrequently: true })

const drawCaption = (ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, text: string): void => {
  ctx.drawImage(source, 0, 0)
  const size = Math.round(Math.min(source.width, source.height) * config.captionScale)
  ctx.font = `700 ${size}px "Baloo 2", "Comic Sans MS", system-ui, sans-serif`
  const width = Math.min(source.width * 0.9, ctx.measureText(text).width + size * 1.4)
  const height = size * 1.7
  const x = (source.width - width) / 2
  const y = source.height - height - size * 0.6
  ctx.fillStyle = SquiggleCaption.fill
  ctx.strokeStyle = SquiggleCaption.ink
  ctx.lineWidth = Math.max(2, size * 0.12)
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, height / 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = SquiggleCaption.ink
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(text, source.width / 2, y + height / 2, width - size)
}

export const captioned = (
  source: HTMLCanvasElement,
  caption: string
): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> => {
  const text = caption.trim()
  if (text === "") {
    return Effect.succeed(source)
  }
  const canvas = document.createElement("canvas")
  canvas.width = source.width
  canvas.height = source.height
  return context(canvas).pipe(
    Effect.map((ctx) => {
      drawCaption(ctx, source, text)
      return canvas
    })
  )
}

export class SquigglePad {
  readonly width: number
  readonly height: number
  readonly #host: HTMLElement
  readonly #onChange: (state: SquiggleState) => void
  readonly #listeners = new AbortController()
  readonly #paper: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #history: Array<ImageData> = []
  #settings: SquiggleSettings
  #pointer: number | null = null
  #last: Point | null = null
  #strokes = 0
  #offered: number | null = null
  #frame: number | null = null
  #base: ImageData | null = null

  static make(options: SquigglePadOptions): Effect.Effect<SquigglePad, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const paper = document.createElement("canvas")
      paper.width = options.width
      paper.height = options.height
      paper.className = "absolute inset-0 size-full"
      const ctx = yield* context(paper)
      return new SquigglePad(options, paper, ctx)
    })
  }

  private constructor(options: SquigglePadOptions, paper: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
    this.width = options.width
    this.height = options.height
    this.#host = options.host
    this.#onChange = options.onChange
    this.#settings = options.settings
    this.#paper = paper
    this.#ctx = ctx
    this.#host.prepend(this.#paper)
    this.#paint()
    const signal = this.#listeners.signal
    this.#host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    this.#host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    this.#host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    this.#host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    this.#host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
    this.#offer(options.settings.offer)
  }

  configure(settings: SquiggleSettings): void {
    this.#settings = settings
    if (!settings.drawing && this.#pointer !== null) {
      this.#pointer = null
      this.#last = null
    }
    this.#offer(settings.offer)
  }

  undo(): void {
    const image = this.#history.pop()
    if (image === undefined) {
      return
    }
    this.#ctx.putImageData(image, 0, 0)
    this.#strokes = Math.max(0, this.#strokes - 1)
    this.#report()
  }

  clear(): void {
    this.#stopTrace()
    this.#paint()
    if (this.#base !== null) {
      this.#ctx.putImageData(this.#base, 0, 0)
    }
    this.#report()
  }

  wipe(): void {
    this.#stopTrace()
    this.#base = null
    this.#paint()
    this.#report()
  }

  keep(): void {
    this.#history.length = 0
    this.#strokes = 0
    this.#base = this.#ctx.getImageData(0, 0, this.width, this.height)
    this.#report()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = document.createElement("canvas")
    canvas.width = this.width
    canvas.height = this.height
    return context(canvas).pipe(
      Effect.map((ctx) => {
        ctx.drawImage(this.#paper, 0, 0)
        return canvas
      })
    )
  }

  destroy(): void {
    this.#stopTrace()
    this.#listeners.abort()
    this.#paper.remove()
  }

  #paint(): void {
    this.#history.length = 0
    this.#strokes = 0
    this.#ctx.fillStyle = SquigglePaper
    this.#ctx.fillRect(0, 0, this.width, this.height)
  }

  #stopTrace(): void {
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame)
      this.#frame = null
    }
  }

  #offer(offer: SquiggleOffer | null): void {
    if (offer === null || offer.key === this.#offered) {
      return
    }
    this.#offered = offer.key
    this.#stopTrace()
    this.#base = null
    this.#paint()
    const scaled = offer.points.map((point) => ({ x: point.x * this.width, y: point.y * this.height }))
    const total = pathLength(scaled)
    const finish = () => {
      this.#frame = null
      this.keep()
    }
    if (reducedMotion() || total === 0) {
      this.#line(scaled, offer.ink, config.squiggleBrush)
      finish()
      return
    }
    const started = performance.now()
    const step = (now: number) => {
      const done = Math.min(1, (now - started) / config.traceMs)
      this.#paint()
      this.#line(pointsUpTo(scaled, total * done), offer.ink, config.squiggleBrush)
      if (done < 1) {
        this.#frame = requestAnimationFrame(step)
      } else {
        finish()
      }
    }
    this.#frame = requestAnimationFrame(step)
    this.#report()
  }

  #line(points: ReadonlyArray<Point>, ink: string, size: number): void {
    const first = points[0]
    if (first === undefined) {
      return
    }
    const ctx = this.#ctx
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.lineWidth = this.#scaled(size)
    ctx.strokeStyle = ink
    ctx.beginPath()
    ctx.moveTo(first.x, first.y)
    for (const point of points.slice(1)) {
      ctx.lineTo(point.x, point.y)
    }
    if (points.length === 1) {
      ctx.lineTo(first.x + 0.01, first.y)
    }
    ctx.stroke()
  }

  #scaled(value: number): number {
    return (value * Math.min(this.width, this.height)) / AppConfig.canvasSize
  }

  #report(): void {
    this.#onChange({ undoable: this.#history.length, strokes: this.#strokes })
  }

  #toCanvas(event: PointerEvent, rect: DOMRect = this.#host.getBoundingClientRect()): Point {
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.width,
      y: ((event.clientY - rect.top) / rect.height) * this.height
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0 || !this.#settings.drawing || this.#frame !== null) {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    const point = this.#toCanvas(event)
    this.#last = point
    const before = this.#ctx.getImageData(0, 0, this.width, this.height)
    this.#history.push(before)
    while (this.#history.length > historyLimit(config.undoLimit, before.data.byteLength)) {
      this.#history.shift()
    }
    this.#line([point], this.#settings.ink, this.#settings.brushSize)
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    event.preventDefault()
    const coalesced = event.getCoalescedEvents?.() ?? []
    const rect = this.#host.getBoundingClientRect()
    for (const sample of coalesced.length > 0 ? coalesced : [event]) {
      const point = this.#toCanvas(sample, rect)
      const last = this.#last ?? point
      if (distance(last, point) > 0) {
        this.#line([last, point], this.#settings.ink, this.#settings.brushSize)
      }
      this.#last = point
    }
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    this.#last = null
    this.#strokes++
    this.#report()
  }
}
