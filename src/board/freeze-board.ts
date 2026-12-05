import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { FreezeFrost, FreezeGlow, FreezePaper, FreezePatches, FreezeSparkles } from "../constants/freeze-paint.ts"
import { isRushing, makePatches, patchAt, seeded } from "../engine/freeze-paint.ts"
import type { FreezeCue, Patch } from "../engine/freeze-paint.ts"
import type { PaintToy } from "../services/paint-toys.ts"
import { pathLength } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"

const config = AppConfig.freezePaint
const TwoPi = Math.PI * 2

export type FreezeBoardEvent =
  | { readonly _tag: "Changed"; readonly strokes: number }
  | { readonly _tag: "Painted" }
  | { readonly _tag: "Slipped" }
  | { readonly _tag: "Rushed" }
  | { readonly _tag: "Strayed" }

export interface FreezeBoardSetup {
  readonly ink: string
  readonly cue: FreezeCue | null
  readonly patches: boolean
  readonly seed: number
  readonly sparkles: number
  readonly graceMs: number
}

interface Point {
  readonly x: number
  readonly y: number
}

interface Stroke {
  readonly color: string
  readonly width: number
  readonly points: Array<Point>
}

interface Flash {
  readonly kind: "flake" | "star"
  readonly x: number
  readonly y: number
  readonly size: number
  readonly color: string
  readonly born: number
  readonly life: number
}

export interface FreezeBoardOptions {
  readonly host: HTMLElement
  readonly width: number
  readonly height: number
  readonly setup: FreezeBoardSetup
  readonly onEvent: (event: FreezeBoardEvent) => void
}

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

interface FreezeSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly cache: HTMLCanvasElement
  readonly cacheCtx: CanvasRenderingContext2D
}

const blob = (ctx: CanvasRenderingContext2D, patch: Patch, width: number) => {
  ctx.beginPath()
  for (const circle of patch.circles) {
    ctx.moveTo(circle.x * width + circle.r * width, circle.y * width)
    ctx.arc(circle.x * width, circle.y * width, circle.r * width, 0, TwoPi)
  }
}

const paintPaper = (ctx: CanvasRenderingContext2D, width: number, height: number, patches: ReadonlyArray<Patch>) => {
  const paper = ctx.createLinearGradient(0, 0, 0, height)
  paper.addColorStop(0, FreezePaper.top)
  paper.addColorStop(1, FreezePaper.bottom)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  for (const patch of patches) {
    const tone = FreezePatches[patch.tone]
    ctx.fillStyle = tone.edge
    ctx.save()
    ctx.translate(0, width * 0.006)
    blob(ctx, patch, width)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = tone.fill
    blob(ctx, patch, width)
    ctx.fill()
  }
}

const drawStroke = (ctx: CanvasRenderingContext2D, stroke: Stroke, from: number) => {
  ctx.strokeStyle = stroke.color
  ctx.fillStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  const points = stroke.points
  const first = points[Math.max(0, from - 1)]
  if (first === undefined) {
    return
  }
  if (points.length === 1) {
    ctx.beginPath()
    ctx.arc(first.x, first.y, stroke.width / 2, 0, TwoPi)
    ctx.fill()
    return
  }
  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  for (let index = Math.max(1, from); index < points.length; index++) {
    const point = points[index]
    if (point !== undefined) {
      ctx.lineTo(point.x, point.y)
    }
  }
  ctx.stroke()
}

const drawFlake = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  for (let arm = 0; arm < 3; arm++) {
    const angle = (arm / 3) * Math.PI
    ctx.beginPath()
    ctx.moveTo(x - Math.cos(angle) * size, y - Math.sin(angle) * size)
    ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size)
    ctx.stroke()
  }
}

const drawStar = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  ctx.beginPath()
  for (let point = 0; point < 8; point++) {
    const angle = (point / 8) * TwoPi - Math.PI / 2
    const radius = point % 2 === 0 ? size : size * 0.32
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (point === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  }
  ctx.closePath()
  ctx.fill()
}

export class FreezeBoard implements PaintToy {
  readonly #width: number
  readonly #height: number
  readonly #host: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #cache: HTMLCanvasElement
  readonly #cacheCtx: CanvasRenderingContext2D
  readonly #onEvent: (event: FreezeBoardEvent) => void
  readonly #listeners = new AbortController()
  readonly #still = reducedMotion()
  #setup: FreezeBoardSetup
  #patches: ReadonlyArray<Patch> = []
  #cueAt = 0
  #strokes: Array<Stroke> = []
  #active: Stroke | null = null
  #pointer: number | null = null
  #last: { readonly x: number; readonly y: number; readonly at: number } | null = null
  #speed = 0
  #trail: Array<{ readonly x: number; readonly y: number; readonly at: number }> = []
  #lastSlip = Number.NEGATIVE_INFINITY
  #flashes: Array<Flash> = []
  #frame: number | null = null

  static make(options: FreezeBoardOptions): Effect.Effect<FreezeBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const canvas = makeCanvas(options.width, options.height)
      canvas.className = "absolute inset-0 size-full"
      const ctx = yield* context2d(canvas)
      const cache = makeCanvas(options.width, options.height)
      const cacheCtx = yield* context2d(cache)
      return new FreezeBoard(options, { canvas, ctx, cache, cacheCtx })
    })
  }

  private constructor(options: FreezeBoardOptions, surfaces: FreezeSurfaces) {
    this.#width = options.width
    this.#height = options.height
    this.#host = options.host
    this.#onEvent = options.onEvent
    this.#setup = options.setup
    this.#canvas = surfaces.canvas
    this.#ctx = surfaces.ctx
    this.#cache = surfaces.cache
    this.#cacheCtx = surfaces.cacheCtx
    this.#patches = this.#patchesFor(options.setup)
    this.#cueAt = performance.now()
    this.#rebuild()
    this.#host.prepend(this.#canvas)
    const signal = this.#listeners.signal
    this.#host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    this.#host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    this.#host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    this.#host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    this.#wake()
  }

  setup(next: FreezeBoardSetup): void {
    const before = this.#setup
    this.#setup = next
    if (before.cue !== next.cue) {
      this.#cueAt = performance.now()
      this.#endStroke()
    }
    if (before.patches !== next.patches || before.seed !== next.seed) {
      this.#patches = this.#patchesFor(next)
      this.#rebuild()
    }
    if (next.sparkles > before.sparkles) {
      this.#sparkle()
    }
    this.#wake()
  }

  configure(): void {
    this.#draw(performance.now())
  }

  undo(): void {
    if (this.#strokes.length === 0) {
      return
    }
    this.#endStroke()
    this.#strokes = this.#strokes.slice(0, -1)
    this.#rebuild()
    this.#wake()
    this.#changed()
  }

  clear(): void {
    this.#endStroke()
    this.#strokes = []
    this.#rebuild()
    this.#wake()
    this.#changed()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = makeCanvas(this.#width, this.#height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        ctx.drawImage(this.#cache, 0, 0)
        return canvas
      })
    )
  }

  destroy(): void {
    this.#listeners.abort()
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame)
    }
    this.#canvas.remove()
  }

  #patchesFor(setup: FreezeBoardSetup): ReadonlyArray<Patch> {
    return setup.patches ? makePatches(setup.seed, this.#width / Math.max(1, this.#height)) : []
  }

  #changed(): void {
    this.#onEvent({ _tag: "Changed", strokes: this.#strokes.length })
  }

  #rebuild(): void {
    const ctx = this.#cacheCtx
    paintPaper(ctx, this.#width, this.#height, this.#patches)
    for (const stroke of this.#strokes) {
      drawStroke(ctx, stroke, 0)
    }
  }

  #point(event: PointerEvent, rect: DOMRect = this.#host.getBoundingClientRect()): Point {
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * this.#width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * this.#height
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0 || this.#setup.cue === null) {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    this.#speed = 0
    this.#trail = [{ ...this.#point(event), at: event.timeStamp || performance.now() }]
    const point = this.#point(event)
    this.#last = { ...point, at: event.timeStamp || performance.now() }
    this.#reach(point, true)
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer || this.#last === null) {
      return
    }
    const events = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : []
    const rect = this.#host.getBoundingClientRect()
    for (const sample of events.length > 0 ? events : [event]) {
      const point = this.#point(sample, rect)
      const at = sample.timeStamp || performance.now()
      const last = this.#last
      if (last === null) {
        return
      }
      this.#trail.push({ x: point.x, y: point.y, at })
      while (this.#trail.length > 2 && at - (this.#trail[1]?.at ?? at) >= config.speedWindowMs) {
        this.#trail.shift()
      }
      const oldest = this.#trail[0]
      if (oldest !== undefined && at - oldest.at >= config.speedWindowMs / 2) {
        this.#speed = pathLength(this.#trail) / this.#width / (at - oldest.at)
      }
      this.#last = { ...point, at }
      this.#reach(point, false)
    }
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    this.#last = null
    this.#endStroke()
  }

  #slip(event: FreezeBoardEvent, point: Point, now: number, flake: boolean): void {
    if (now - this.#lastSlip < config.slipGapMs) {
      return
    }
    this.#lastSlip = now
    if (flake) {
      this.#flashes.push({
        kind: "flake",
        x: point.x,
        y: point.y,
        size: this.#width * 0.035,
        color: FreezeFrost.flake,
        born: performance.now(),
        life: 700
      })
    }
    this.#onEvent(event)
  }

  #reach(point: Point, fresh: boolean): void {
    this.#wake()
    const cue = this.#setup.cue
    const now = performance.now()
    if (cue === null) {
      return
    }
    if (cue === "freeze") {
      this.#endStroke()
      if (now - this.#cueAt > this.#setup.graceMs) {
        this.#slip({ _tag: "Slipped" }, point, now, true)
      }
      return
    }
    if (cue === "slow" && !fresh && isRushing(this.#speed, 1, config.slowSpeed)) {
      this.#endStroke()
      this.#slip({ _tag: "Rushed" }, point, now, false)
      return
    }
    if (cue === "blue" && patchAt(this.#patches, point.x / this.#width, point.y / this.#width) !== "blue") {
      this.#endStroke()
      this.#slip({ _tag: "Strayed" }, point, now, true)
      return
    }
    this.#paint(point)
  }

  #paint(point: Point): void {
    const ctx = this.#cacheCtx
    if (this.#active === null) {
      this.#active = { color: this.#setup.ink, width: this.#width * config.brushSize, points: [point] }
      this.#strokes.push(this.#active)
      drawStroke(ctx, this.#active, 0)
      this.#onEvent({ _tag: "Painted" })
      this.#changed()
      return
    }
    this.#active.points.push(point)
    drawStroke(ctx, this.#active, this.#active.points.length - 1)
  }

  #endStroke(): void {
    this.#active = null
  }

  #sparkle(): void {
    const random = seeded(Math.round(performance.now()))
    const points = this.#strokes.flatMap((stroke) => stroke.points)
    const count = Math.min(26, 10 + Math.round(points.length / 20))
    for (let index = 0; index < count; index++) {
      const near = points.length > 0 ? points[Math.floor(random() * points.length)] : undefined
      this.#flashes.push({
        kind: "star",
        x: (near?.x ?? random() * this.#width) + (random() - 0.5) * this.#width * 0.08,
        y: (near?.y ?? random() * this.#height) + (random() - 0.5) * this.#width * 0.08,
        size: this.#width * (0.018 + random() * 0.022),
        color: FreezeSparkles[index % FreezeSparkles.length] ?? FreezeGlow,
        born: performance.now() + random() * 400,
        life: config.sparkleMs
      })
    }
  }

  #wake(): void {
    if (this.#frame === null && !this.#listeners.signal.aborted) {
      this.#frame = requestAnimationFrame((now) => this.#tick(now))
    }
  }

  #moving(now: number): boolean {
    const cue = this.#setup.cue
    return (
      this.#flashes.length > 0 || (!this.#still && (cue === "blue" || (cue === "freeze" && now - this.#cueAt < 300)))
    )
  }

  #tick(now: number): void {
    this.#frame = null
    this.#draw(now)
    if (this.#moving(now)) {
      this.#wake()
    }
  }

  #draw(now: number): void {
    const ctx = this.#ctx
    const width = this.#width
    ctx.drawImage(this.#cache, 0, 0)
    const cue = this.#setup.cue
    const wave = this.#still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260)
    if (cue === "blue") {
      ctx.strokeStyle = FreezeGlow
      ctx.lineWidth = width * (0.008 + wave * 0.006)
      for (const patch of this.#patches) {
        if (patch.tone === "blue") {
          blob(ctx, patch, width)
          ctx.stroke()
        }
      }
    }
    if (cue === "freeze") {
      const fade = this.#still ? 1 : Math.min(1, (now - this.#cueAt) / 300)
      ctx.globalAlpha = fade
      ctx.fillStyle = FreezeFrost.veil
      ctx.fillRect(0, 0, width, this.#height)
      ctx.strokeStyle = FreezeFrost.edge
      ctx.lineWidth = Math.max(2, width * 0.005)
      ctx.lineCap = "round"
      const step = width / 7
      for (let x = step / 2; x < width; x += step) {
        drawFlake(ctx, x, width * 0.03, width * 0.018)
        drawFlake(ctx, x, this.#height - width * 0.03, width * 0.018)
      }
      ctx.globalAlpha = 1
    }
    this.#flashes = this.#flashes.filter((flash) => now - flash.born < flash.life)
    for (const flash of this.#flashes) {
      const age = now - flash.born
      if (age < 0) {
        continue
      }
      const t = age / flash.life
      ctx.globalAlpha = Math.max(0, 1 - t)
      const scale = this.#still ? 1 : 0.6 + Math.sin(Math.min(1, t * 2) * Math.PI) * 0.6
      if (flash.kind === "flake") {
        ctx.strokeStyle = flash.color
        ctx.lineWidth = Math.max(2, width * 0.006)
        ctx.lineCap = "round"
        drawFlake(ctx, flash.x, flash.y, flash.size * scale)
      } else {
        ctx.fillStyle = flash.color
        drawStar(ctx, flash.x, flash.y - (this.#still ? 0 : t * width * 0.03), flash.size * scale)
      }
      ctx.globalAlpha = 1
    }
  }
}
