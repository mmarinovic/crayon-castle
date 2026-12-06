import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import {
  PadPaper,
  RainbowBrush,
  ScratchConfetti,
  ScratchCover,
  ScratchRainbow,
  ScratchSky
} from "../constants/symmetry-drawing.ts"
import type { ScratchBackdrop } from "../constants/symmetry-drawing.ts"
import {
  coverageOf,
  kaleidoscopeTransforms,
  freeTransforms,
  mirrorTransforms,
  pointsAlong,
  rainbowHue,
  scratchAlong,
  scratchAt,
  scratchGrid,
  symmetricPoints
} from "../engine/symmetry-drawing.ts"
import type { MirrorAxis, ScratchGrid, Transform } from "../engine/symmetry-drawing.ts"
import { historyLimit } from "../engine/history.ts"
import { seededRandom } from "../engine/random.ts"
import type { Point } from "../engine/geometry.ts"
import { distance } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"
import { starPolygon } from "../engine/geometry.ts"
import { BasicInks, White } from "../constants/basic-colors.ts"

export type PadSettings =
  | { readonly _tag: "Mirror"; readonly axis: MirrorAxis; readonly ink: string; readonly brushSize: number }
  | { readonly _tag: "Free"; readonly ink: string; readonly brushSize: number }
  | {
      readonly _tag: "Kaleidoscope"
      readonly slices: number
      readonly ink: string
      readonly rainbow: boolean
      readonly brushSize: number
    }
  | { readonly _tag: "Scratch"; readonly backdrop: ScratchBackdrop; readonly tipSize: number }

export interface PadState {
  readonly undoable: number
  readonly strokes: number
  readonly coverage: number
}

export interface PadOptions {
  readonly host: HTMLElement
  readonly width: number
  readonly height: number
  readonly settings: PadSettings
  readonly onChange: (state: PadState) => void
}

const layerClass = "absolute inset-0 size-full"

const context = (canvas: HTMLCanvasElement): Effect.Effect<CanvasRenderingContext2D, CanvasContextUnavailable> =>
  context2d(canvas, { willReadFrequently: true })

const makeLayer = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  canvas.className = layerClass
  return canvas
}

const transformsOf = (settings: PadSettings): ReadonlyArray<Transform> =>
  settings._tag === "Mirror"
    ? mirrorTransforms(settings.axis)
    : settings._tag === "Kaleidoscope"
      ? kaleidoscopeTransforms(settings.slices)
      : settings._tag === "Free"
        ? freeTransforms
        : []

const starPath = (ctx: CanvasRenderingContext2D, x: number, y: number, outer: number) => {
  ctx.beginPath()
  for (const point of starPolygon({ x, y }, outer, outer * 0.45)) {
    ctx.lineTo(point.x, point.y)
  }
  ctx.closePath()
}

const pick = <A>(items: ReadonlyArray<A>, random: () => number, fallback: A): A =>
  items[Math.floor(random() * items.length)] ?? fallback

const paintRainbow = (ctx: CanvasRenderingContext2D, width: number, height: number, random: () => number) => {
  const size = Math.min(width, height)
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  ScratchRainbow.forEach((color, index) => gradient.addColorStop(index / (ScratchRainbow.length - 1), color))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.globalAlpha = 0.35
  ctx.fillStyle = White
  for (let index = 0; index < AppConfig.symmetryDrawing.scratch.stars / 3; index++) {
    starPath(ctx, random() * width, random() * height, size * (0.006 + random() * 0.014))
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

const paintStars = (ctx: CanvasRenderingContext2D, width: number, height: number, random: () => number) => {
  const size = Math.min(width, height)
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, ScratchSky.top)
  gradient.addColorStop(0.6, ScratchSky.middle)
  gradient.addColorStop(1, ScratchSky.bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = ScratchSky.moon
  ctx.beginPath()
  ctx.arc(width - size * 0.26, size * 0.26, size * 0.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = ScratchSky.crater
  for (const [x, y, r] of [
    [0.71, 0.23, 0.022],
    [0.77, 0.3, 0.015],
    [0.78, 0.21, 0.011]
  ] as const) {
    ctx.beginPath()
    ctx.arc(width - size * (1 - x), size * y, size * r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let index = 0; index < AppConfig.symmetryDrawing.scratch.stars; index++) {
    ctx.fillStyle = pick(ScratchSky.stars, random, White)
    const big = random() < 0.18
    starPath(
      ctx,
      random() * width,
      random() * height,
      size * (big ? 0.016 + random() * 0.014 : 0.004 + random() * 0.005)
    )
    ctx.fill()
  }
}

const paintConfetti = (ctx: CanvasRenderingContext2D, width: number, height: number, random: () => number) => {
  const size = Math.min(width, height)
  ctx.fillStyle = ScratchConfetti.paper
  ctx.fillRect(0, 0, width, height)
  for (let index = 0; index < AppConfig.symmetryDrawing.scratch.confetti; index++) {
    ctx.save()
    ctx.translate(random() * width, random() * height)
    ctx.rotate(random() * Math.PI)
    ctx.fillStyle = pick(ScratchConfetti.pieces, random, BasicInks.red)
    const piece = size * (0.012 + random() * 0.014)
    if (random() < 0.4) {
      ctx.beginPath()
      ctx.arc(0, 0, piece * 0.7, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillRect(-piece, -piece * 0.4, piece * 2, piece * 0.8)
    }
    ctx.restore()
  }
}

const paintBackdrop = (ctx: CanvasRenderingContext2D, width: number, height: number, backdrop: ScratchBackdrop) => {
  const random = seededRandom(AppConfig.symmetryDrawing.scratch.seed)
  if (backdrop === "rainbow") {
    paintRainbow(ctx, width, height, random)
  } else if (backdrop === "stars") {
    paintStars(ctx, width, height, random)
  } else {
    paintConfetti(ctx, width, height, random)
  }
}

const paintCover = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
  const size = Math.min(width, height)
  ctx.globalCompositeOperation = "source-over"
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, ScratchCover.top)
  gradient.addColorStop(1, ScratchCover.bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  const random = seededRandom(AppConfig.symmetryDrawing.scratch.seed + 1)
  ctx.fillStyle = ScratchCover.dots
  for (let index = 0; index < AppConfig.symmetryDrawing.scratch.coverDots; index++) {
    ctx.beginPath()
    ctx.arc(random() * width, random() * height, size * (0.002 + random() * 0.004), 0, Math.PI * 2)
    ctx.fill()
  }
}

const drawTip = (tip: HTMLCanvasElement, ctx: CanvasRenderingContext2D, diameter: number): void => {
  const size = Math.max(2, Math.ceil(diameter))
  tip.width = tip.height = size
  const radius = size / 2
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius)
  gradient.addColorStop(0, "rgba(0,0,0,1)")
  gradient.addColorStop(0.55, "rgba(0,0,0,0.95)")
  gradient.addColorStop(1, "rgba(0,0,0,0)")
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
}

interface SymmetrySurfaces {
  readonly paper: HTMLCanvasElement
  readonly paperCtx: CanvasRenderingContext2D
  readonly cover: HTMLCanvasElement
  readonly coverCtx: CanvasRenderingContext2D
  readonly tip: HTMLCanvasElement
  readonly tipCtx: CanvasRenderingContext2D
}

export class SymmetryPad {
  readonly width: number
  readonly height: number
  readonly #host: HTMLElement
  readonly #onChange: (state: PadState) => void
  readonly #listeners = new AbortController()
  readonly #paper: HTMLCanvasElement
  readonly #paperCtx: CanvasRenderingContext2D
  readonly #cover: HTMLCanvasElement
  readonly #coverCtx: CanvasRenderingContext2D
  readonly #history: Array<ImageData> = []
  #settings: PadSettings
  #transforms: ReadonlyArray<Transform>
  #grid: ScratchGrid
  readonly #tip: HTMLCanvasElement
  readonly #tipCtx: CanvasRenderingContext2D
  #pointer: number | null = null
  #last: Point | null = null
  #travelled = 0
  #hueStart = 0
  #strokes = 0
  #revealTimer: ReturnType<typeof setTimeout> | null = null

  static make(options: PadOptions): Effect.Effect<SymmetryPad, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const paper = makeLayer(options.width, options.height)
      const paperCtx = yield* context(paper)
      const cover = makeLayer(options.width, options.height)
      const coverCtx = yield* context(cover)
      const tip = document.createElement("canvas")
      const tipCtx = yield* context(tip)
      return new SymmetryPad(options, { paper, paperCtx, cover, coverCtx, tip, tipCtx })
    })
  }

  private constructor(options: PadOptions, surfaces: SymmetrySurfaces) {
    this.width = options.width
    this.height = options.height
    this.#host = options.host
    this.#onChange = options.onChange
    this.#settings = options.settings
    this.#transforms = transformsOf(options.settings)
    this.#paper = surfaces.paper
    this.#paperCtx = surfaces.paperCtx
    this.#cover = surfaces.cover
    this.#coverCtx = surfaces.coverCtx
    this.#grid = this.#freshGrid()
    this.#tip = surfaces.tip
    this.#tipCtx = surfaces.tipCtx
    drawTip(this.#tip, this.#tipCtx, this.#scaledTip(this.#tipSize()))
    this.#host.prepend(this.#paper, this.#cover)
    this.#reset()
    const signal = this.#listeners.signal
    const host = this.#host
    host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
  }

  configure(settings: PadSettings): void {
    const previous = this.#settings
    this.#settings = settings
    this.#transforms = transformsOf(settings)
    if (settings._tag === "Scratch") {
      drawTip(this.#tip, this.#tipCtx, this.#scaledTip(settings.tipSize))
      if (previous._tag !== "Scratch" || previous.backdrop !== settings.backdrop) {
        this.#reset()
        this.#report()
      }
    }
  }

  undo(): void {
    const image = this.#history.pop()
    if (image === undefined) {
      return
    }
    this.#paperCtx.putImageData(image, 0, 0)
    this.#strokes = Math.max(0, this.#strokes - 1)
    this.#report()
  }

  clear(): void {
    this.#reset()
    this.#report()
  }

  revealAll(): void {
    if (this.#settings._tag !== "Scratch") {
      return
    }
    this.#grid.cells.fill(1)
    const finish = () => {
      this.#revealTimer = null
      this.#coverCtx.clearRect(0, 0, this.width, this.height)
      this.#cover.style.transition = ""
      this.#cover.style.opacity = ""
    }
    if (reducedMotion()) {
      finish()
    } else {
      this.#cover.style.transition = `opacity ${AppConfig.symmetryDrawing.scratch.revealMs}ms ease-out`
      this.#cover.style.opacity = "0"
      this.#revealTimer = setTimeout(finish, AppConfig.symmetryDrawing.scratch.revealMs)
    }
    this.#report()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = document.createElement("canvas")
    canvas.width = this.width
    canvas.height = this.height
    return context(canvas).pipe(
      Effect.map((ctx) => {
        ctx.drawImage(this.#paper, 0, 0)
        if (this.#settings._tag === "Scratch" && this.#revealTimer === null) {
          ctx.drawImage(this.#cover, 0, 0)
        }
        return canvas
      })
    )
  }

  destroy(): void {
    this.#listeners.abort()
    if (this.#revealTimer !== null) {
      clearTimeout(this.#revealTimer)
    }
    this.#paper.remove()
    this.#cover.remove()
  }

  #tipSize(): number {
    return this.#settings._tag === "Scratch" ? this.#settings.tipSize : AppConfig.symmetryDrawing.scratch.defaultTip
  }

  #scaled(value: number): number {
    return (value * Math.min(this.width, this.height)) / AppConfig.canvasSize
  }

  #scaledTip(value: number): number {
    return (value * Math.sqrt(this.width * this.height)) / AppConfig.canvasSize
  }

  #freshGrid(): ScratchGrid {
    const columns = AppConfig.symmetryDrawing.scratch.gridSize
    return scratchGrid(columns, Math.max(1, Math.round((columns * this.height) / this.width)))
  }

  #reset(): void {
    this.#history.length = 0
    this.#strokes = 0
    this.#grid = this.#freshGrid()
    if (this.#revealTimer !== null) {
      clearTimeout(this.#revealTimer)
      this.#revealTimer = null
    }
    this.#cover.style.transition = ""
    this.#cover.style.opacity = ""
    if (this.#settings._tag === "Scratch") {
      paintBackdrop(this.#paperCtx, this.width, this.height, this.#settings.backdrop)
      paintCover(this.#coverCtx, this.width, this.height)
      this.#cover.hidden = false
    } else {
      this.#paperCtx.fillStyle = PadPaper
      this.#paperCtx.fillRect(0, 0, this.width, this.height)
      this.#coverCtx.clearRect(0, 0, this.width, this.height)
      this.#cover.hidden = true
    }
  }

  #report(): void {
    this.#onChange({ undoable: this.#history.length, strokes: this.#strokes, coverage: coverageOf(this.#grid) })
  }

  #toCanvas(event: PointerEvent, rect: DOMRect = this.#host.getBoundingClientRect()): Point {
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.width,
      y: ((event.clientY - rect.top) / rect.height) * this.height
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0) {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    const point = this.#toCanvas(event)
    this.#last = point
    this.#travelled = 0
    if (this.#settings._tag !== "Scratch") {
      const before = this.#paperCtx.getImageData(0, 0, this.width, this.height)
      this.#history.push(before)
      while (this.#history.length > historyLimit(AppConfig.symmetryDrawing.undoLimit, before.data.byteLength)) {
        this.#history.shift()
      }
    }
    this.#segment(point, point)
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
      this.#segment(last, point)
      this.#travelled += distance(last, point)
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
    if (this.#settings._tag === "Kaleidoscope" && this.#settings.rainbow) {
      this.#hueStart = rainbowHue(
        this.#travelled,
        this.#scaled(AppConfig.symmetryDrawing.rainbowPeriod),
        this.#hueStart
      )
    }
    this.#report()
  }

  #segment(from: Point, to: Point): void {
    const settings = this.#settings
    if (settings._tag === "Scratch") {
      this.#scratch(from, to)
      return
    }
    const ctx = this.#paperCtx
    const center = { x: this.width / 2, y: this.height / 2 }
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.lineWidth = this.#scaled(settings.brushSize)
    ctx.strokeStyle =
      settings._tag === "Kaleidoscope" && settings.rainbow
        ? `hsl(${rainbowHue(this.#travelled, this.#scaled(AppConfig.symmetryDrawing.rainbowPeriod), this.#hueStart)} ${RainbowBrush.saturation}% ${RainbowBrush.lightness}%)`
        : settings.ink
    const starts = symmetricPoints(from, center, this.#transforms)
    const ends = symmetricPoints(to, center, this.#transforms)
    ctx.beginPath()
    starts.forEach((start, index) => {
      const end = ends[index] ?? start
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x === start.x && end.y === start.y ? end.x + 0.01 : end.x, end.y)
    })
    ctx.stroke()
  }

  #scratch(from: Point, to: Point): void {
    const ctx = this.#coverCtx
    const tip = this.#tip
    const radius = tip.width / 2
    ctx.globalCompositeOperation = "destination-out"
    const points = from === to ? [to] : pointsAlong(from, to, radius / 4)
    for (const point of points) {
      ctx.drawImage(tip, point.x - radius, point.y - radius)
    }
    ctx.globalCompositeOperation = "source-over"
    const reach = radius * AppConfig.symmetryDrawing.scratch.coverageRadius * 2
    if (from === to) {
      scratchAt(this.#grid, to, reach, this.width, this.height)
    } else {
      scratchAlong(this.#grid, from, to, reach, this.width, this.height)
    }
  }
}
