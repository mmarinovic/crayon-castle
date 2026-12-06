import { Effect } from "effect"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import type { Point } from "../engine/geometry.ts"
import { historyLimit } from "../engine/history.ts"
import { seededRandom } from "../engine/random.ts"
import type { Random } from "../engine/random.ts"
import type { PaintToy, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { context2d } from "./canvas-context.ts"

export interface PaperTone {
  readonly sheet: string
  readonly grain: string
  readonly shade: string
}

export interface PaperSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly paper: HTMLCanvasElement
  readonly paperCtx: CanvasRenderingContext2D
  readonly paint: HTMLCanvasElement
  readonly paintCtx: CanvasRenderingContext2D
}

export const makeCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

export const paperSurfaces = (width: number, height: number): Effect.Effect<PaperSurfaces, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const canvas = makeCanvas(width, height)
    canvas.className = "absolute inset-0 size-full"
    const paper = makeCanvas(width, height)
    const paint = makeCanvas(width, height)
    return {
      canvas,
      ctx: yield* context2d(canvas),
      paper,
      paperCtx: yield* context2d(paper),
      paint,
      paintCtx: yield* context2d(paint, { willReadFrequently: true })
    }
  })

export const drawPaper = (ctx: CanvasRenderingContext2D, width: number, height: number, tone: PaperTone): void => {
  const random = seededRandom(11)
  const unit = Math.sqrt(width * height) / 1000
  ctx.fillStyle = tone.sheet
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = tone.shade
  const specks = Math.round((width * height) / (14 * unit * 14 * unit))
  for (let index = 0; index < specks; index++) {
    ctx.beginPath()
    ctx.arc(random() * width, random() * height, (0.6 + random() * 1.6) * unit, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = tone.grain
  ctx.lineWidth = Math.max(1, unit * 1.4)
  ctx.lineCap = "round"
  const fibres = Math.round((width * height) / (900 * unit * unit) / 1.5)
  for (let index = 0; index < fibres; index++) {
    const x = random() * width
    const y = random() * height
    const angle = random() * Math.PI
    const length = (3 + random() * 10) * unit
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
    ctx.stroke()
  }
}

export const tracePolygon = (ctx: CanvasRenderingContext2D, points: ReadonlyArray<Point>): void => {
  const count = points.length
  const first = points[0]
  const last = points[count - 1]
  if (first === undefined || last === undefined || count < 3) {
    return
  }
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2)
  for (let index = 0; index < count; index++) {
    const point = points[index]
    const next = points[(index + 1) % count]
    if (point !== undefined && next !== undefined) {
      ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
    }
  }
  ctx.closePath()
}

export abstract class PaperToy<S extends ToySettings & { readonly seed: number }, Snap> implements PaintToy {
  protected readonly width: number
  protected readonly height: number
  protected readonly unit: number
  protected readonly host: HTMLElement
  protected readonly canvas: HTMLCanvasElement
  protected readonly ctx: CanvasRenderingContext2D
  protected readonly paper: HTMLCanvasElement
  protected readonly paint: HTMLCanvasElement
  protected readonly paintCtx: CanvasRenderingContext2D
  protected random: Random
  protected settings: S
  protected strokes = 0
  readonly #onChange: ToyOptions<S>["onChange"]
  readonly #listeners = new AbortController()
  readonly #undoLimit: number
  #history: Array<Snap> = []
  #pointer: number | null = null
  #frame: number | null = null

  protected constructor(options: ToyOptions<S>, surfaces: PaperSurfaces, tone: PaperTone, seed: number, undo: number) {
    this.width = options.width
    this.height = options.height
    this.unit = Math.sqrt(options.width * options.height) / 1000
    this.host = options.host
    this.settings = options.settings
    this.#onChange = options.onChange
    this.#undoLimit = undo
    this.canvas = surfaces.canvas
    this.ctx = surfaces.ctx
    this.paper = surfaces.paper
    this.paint = surfaces.paint
    this.paintCtx = surfaces.paintCtx
    this.random = seededRandom(seed >>> 0 || 1)
    drawPaper(surfaces.paperCtx, this.width, this.height, tone)
    this.host.prepend(this.canvas)
    const signal = this.#listeners.signal
    this.host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    this.host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    this.host.addEventListener("pointerup", (event) => this.#up(event, true), { signal })
    this.host.addEventListener("pointercancel", (event) => this.#up(event, false), { signal })
    this.host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
  }

  abstract configure(settings: ToySettings): void

  protected abstract press(point: Point): void

  protected abstract drag(point: Point): void

  protected abstract release(point: Point, finished: boolean): void

  protected animate(_now: number): boolean {
    return false
  }

  protected overlay(_ctx: CanvasRenderingContext2D, _now: number): void {}

  protected settle(): void {}

  protected halt(): void {}

  protected adopt(settings: S): void {
    if (settings.seed !== this.settings.seed) {
      this.random = seededRandom(settings.seed >>> 0 || 1)
    }
    this.settings = settings
  }

  protected abstract capture(): Snap

  protected abstract restore(snap: Snap): void

  protected snapBytes(): number {
    return this.width * this.height * 4
  }

  protected wipe(): void {
    this.paintCtx.clearRect(0, 0, this.width, this.height)
  }

  protected drawArt(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.paper, 0, 0)
    ctx.drawImage(this.paint, 0, 0)
  }

  protected start(): void {
    this.report()
    this.wake()
  }

  protected remember(): void {
    this.#history.push(this.capture())
    while (this.#history.length > historyLimit(this.#undoLimit, this.snapBytes())) {
      this.#history.shift()
    }
  }

  protected report(): void {
    this.#onChange({ undoable: this.#history.length, strokes: this.strokes, ready: true })
  }

  protected wake(): void {
    if (this.#frame === null && !this.#listeners.signal.aborted) {
      this.#frame = requestAnimationFrame((now) => this.#tick(now))
    }
  }

  protected get pressing(): boolean {
    return this.#pointer !== null
  }

  undo(): void {
    const snap = this.#history.pop()
    if (snap === undefined) {
      return
    }
    this.halt()
    this.restore(snap)
    this.strokes = Math.max(0, this.strokes - 1)
    this.report()
    this.wake()
  }

  clear(): void {
    this.halt()
    this.#history = []
    this.strokes = 0
    this.wipe()
    this.report()
    this.wake()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = makeCanvas(this.width, this.height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        this.settle()
        this.drawArt(ctx)
        this.wake()
        return canvas
      })
    )
  }

  destroy(): void {
    this.#listeners.abort()
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame)
    }
    this.canvas.remove()
  }

  #point(event: PointerEvent, rect: DOMRect): Point {
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * this.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * this.height
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0) {
      return
    }
    event.preventDefault()
    this.host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    this.press(this.#point(event, this.host.getBoundingClientRect()))
    this.wake()
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    event.preventDefault()
    const rect = this.host.getBoundingClientRect()
    const samples = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : []
    for (const sample of samples.length > 0 ? samples : [event]) {
      this.drag(this.#point(sample, rect))
    }
    this.wake()
  }

  #up(event: PointerEvent, finished: boolean): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    this.release(this.#point(event, this.host.getBoundingClientRect()), finished)
    this.wake()
  }

  #tick(now: number): void {
    this.#frame = null
    const moving = this.animate(now)
    this.drawArt(this.ctx)
    this.overlay(this.ctx, now)
    if (moving || this.pressing) {
      this.wake()
    }
  }
}
