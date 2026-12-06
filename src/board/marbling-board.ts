import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { MarblingPaper, MarblingTool, MarblingWater } from "../constants/marbling.ts"
import {
  applyDrop,
  applyTines,
  circlePolygon,
  growRadius,
  pickColor,
  radiusForHold,
  rakeTines,
  refine
} from "../engine/marbling.ts"
import type { InkBlot } from "../engine/marbling.ts"
import type { MarblingSettings, PaintToy, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { seededRandom } from "../engine/random.ts"
import type { Point, Polygon } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"
import { clamp } from "../engine/geometry.ts"

const config = AppConfig.marbling

type Phase =
  { readonly _tag: "Water" } | { readonly _tag: "Papering"; readonly started: number } | { readonly _tag: "Print" }

interface ActiveDrop {
  readonly center: Point
  readonly color: string
  readonly target: number
  readonly started: number
  radius: number
  held: boolean
}

const easeInOut = (value: number) => (value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2)

interface MarblingSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly fibres: HTMLCanvasElement
}

const tracePolygon = (ctx: CanvasRenderingContext2D, points: Polygon) => {
  const count = points.length
  const last = points[count - 1]
  const first = points[0]
  if (!first || !last || count < 3) {
    return
  }
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2)
  for (let index = 0; index < count; index++) {
    const point = points[index]
    const next = points[(index + 1) % count]
    if (point && next) {
      ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
    }
  }
  ctx.closePath()
}

const drawFibres = (ctx: CanvasRenderingContext2D, width: number, height: number): void => {
  const size = width
  const random = seededRandom(7)
  ctx.strokeStyle = MarblingPaper.fibre
  ctx.lineWidth = Math.max(1, size / 700)
  for (let index = 0; index < Math.round((900 * height) / width); index++) {
    const x = random() * width
    const y = random() * height
    const angle = random() * Math.PI
    const length = (4 + random() * 14) * (size / 1000)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
    ctx.stroke()
  }
}

const makeFibres = (width: number, height: number): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    drawFibres(yield* context2d(canvas), width, height)
    return canvas
  })

export class MarblingBoard implements PaintToy {
  readonly #width: number
  readonly #height: number
  readonly #scale: number
  readonly #host: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #fibres: HTMLCanvasElement
  readonly #onChange: ToyOptions<MarblingSettings>["onChange"]
  readonly #listeners = new AbortController()
  readonly #random = seededRandom(Date.now() % 100_000)
  #settings: MarblingSettings
  #blots: Array<InkBlot> = []
  #history: Array<Array<InkBlot>> = []
  #strokes = 0
  #colorIndex = 0
  #phase: Phase = { _tag: "Water" }
  #drop: ActiveDrop | null = null
  #pointer: number | null = null
  #last: Point | null = null
  #pressed: Point | null = null
  #swirling = false
  #cursor: Point | null = null
  #normal: Point = { x: 0, y: 1 }
  #frame: number | null = null

  static make(options: ToyOptions<MarblingSettings>): Effect.Effect<MarblingBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const canvas = document.createElement("canvas")
      canvas.width = options.width
      canvas.height = options.height
      canvas.className = "absolute inset-0 size-full"
      const ctx = yield* context2d(canvas)
      const fibres = yield* makeFibres(options.width, options.height)
      return new MarblingBoard(options, { canvas, ctx, fibres })
    })
  }

  private constructor(options: ToyOptions<MarblingSettings>, surfaces: MarblingSurfaces) {
    this.#width = options.width
    this.#height = options.height
    this.#scale = options.width / config.scene
    this.#host = options.host
    this.#settings = options.settings
    this.#onChange = options.onChange
    this.#canvas = surfaces.canvas
    this.#ctx = surfaces.ctx
    this.#fibres = surfaces.fibres
    this.#host.prepend(this.#canvas)
    const signal = this.#listeners.signal
    this.#host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    this.#host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    this.#host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    this.#host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    this.#host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
    this.#draw()
    this.#report()
  }

  configure(settings: ToySettings): void {
    if (settings._tag !== "Marbling") {
      return
    }
    const wasPaper = this.#settings.paper
    this.#settings = settings
    if (settings.paper && !wasPaper) {
      this.#finishDrop()
      this.#phase = reducedMotion() ? { _tag: "Print" } : { _tag: "Papering", started: performance.now() }
      this.#report()
      this.#schedule()
    } else if (!settings.paper && wasPaper) {
      this.#phase = { _tag: "Water" }
      this.#report()
      this.#schedule()
    }
  }

  undo(): void {
    const previous = this.#history.pop()
    if (previous === undefined || this.#phase._tag !== "Water") {
      return
    }
    this.#drop = null
    this.#blots = previous
    this.#strokes = Math.max(0, this.#strokes - 1)
    this.#report()
    this.#schedule()
  }

  clear(): void {
    this.#blots = []
    this.#history = []
    this.#drop = null
    this.#strokes = 0
    this.#colorIndex = 0
    this.#phase = { _tag: "Water" }
    this.#report()
    this.#schedule()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = document.createElement("canvas")
    canvas.width = this.#width
    canvas.height = this.#height
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        this.#finishDrop()
        this.#paintPrint(ctx)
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

  #report(): void {
    this.#onChange({ undoable: this.#history.length, strokes: this.#strokes, ready: this.#phase._tag === "Print" })
  }

  #toScene(event: PointerEvent): Point {
    const rect = this.#host.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * config.scene,
      y: ((event.clientY - rect.top) / rect.height) * (this.#height / this.#scale)
    }
  }

  #remember(): void {
    this.#history.push(this.#blots)
    if (this.#history.length > config.undoLimit) {
      this.#history.shift()
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0 || this.#phase._tag !== "Water") {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    const point = this.#toScene(event)
    this.#finishDrop()
    this.#remember()
    this.#strokes++
    if (this.#settings.tool === "drop") {
      const [low, high] = config.tapRadius
      const color = pickColor(this.#settings.colors, this.#colorIndex++, MarblingPaper.sheet)
      this.#blots = [...this.#blots, { color, points: [] }]
      this.#drop = {
        center: point,
        color,
        target: low + (high - low) * this.#random(),
        started: performance.now(),
        radius: 0,
        held: true
      }
      if (this.#blots.length > config.maxBlots) {
        this.#blots = this.#blots.slice(1)
      }
    }
    this.#last = point
    this.#pressed = point
    this.#swirling = false
    this.#cursor = point
    this.#report()
    this.#schedule()
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    event.preventDefault()
    const point = this.#toScene(event)
    this.#cursor = point
    const pressed = this.#pressed
    if (this.#settings.tool === "drop" && !this.#swirling && pressed !== null) {
      if (Math.hypot(point.x - pressed.x, point.y - pressed.y) < config.swirlAfter) {
        this.#schedule()
        return
      }
      this.#finishDrop()
      this.#swirling = true
    }
    if (this.#last === null) {
      this.#schedule()
      return
    }
    const from = this.#last
    const distance = Math.hypot(point.x - from.x, point.y - from.y)
    if (distance > 0) {
      this.#normal = { x: -(point.y - from.y) / distance, y: (point.x - from.x) / distance }
    }
    const steps = Math.max(1, Math.ceil(distance / 14))
    let previous = from
    for (let step = 1; step <= steps; step++) {
      const next = {
        x: from.x + ((point.x - from.x) * step) / steps,
        y: from.y + ((point.y - from.y) * step) / steps
      }
      this.#comb(previous, next)
      previous = next
    }
    this.#last = point
    this.#schedule()
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    this.#last = null
    this.#pressed = null
    this.#swirling = false
    this.#cursor = null
    if (this.#drop) {
      this.#drop.held = false
    }
    this.#schedule()
  }

  #comb(from: Point, to: Point): void {
    const tool = this.#settings.tool
    const options = tool === "rake" ? config.rake : config.stylus
    const tines = tool === "rake" ? rakeTines(from, to, config.rake.tines, config.rake.spacing) : [[from, to] as const]
    this.#blots = applyTines(this.#blots, tines, options).map((blot) => ({
      color: blot.color,
      points: refine(blot.points, config.maxEdge, config.maxVertices)
    }))
  }

  #growDrop(now: number): boolean {
    const drop = this.#drop
    if (drop === null) {
      return false
    }
    const seconds = (now - drop.started) / 1000
    const spread = config.spreadMs / 1000
    const settled = seconds >= spread
    const wanted = settled
      ? drop.held
        ? radiusForHold(drop.target, config.maxRadius, config.holdGrowth, seconds - spread)
        : Math.max(drop.radius, drop.target)
      : drop.target * (1 - Math.pow(1 - seconds / spread, 3))
    this.#setDropRadius(drop, wanted)
    const growing = !settled || (drop.held && wanted < config.maxRadius)
    if (!growing) {
      this.#drop = null
    }
    return growing
  }

  #setDropRadius(drop: ActiveDrop, radius: number): void {
    if (radius <= drop.radius) {
      return
    }
    const extra = growRadius(drop.radius, radius)
    const older = this.#blots.slice(0, -1)
    const vertices = clamp(Math.ceil((Math.PI * 2 * radius) / config.maxEdge), config.vertices, config.maxVertices)
    this.#blots = [
      ...applyDrop(older, drop.center, extra).map((blot) => ({
        color: blot.color,
        points: refine(blot.points, config.maxEdge * 2, config.maxVertices)
      })),
      { color: drop.color, points: circlePolygon(drop.center, radius, vertices) }
    ]
    drop.radius = radius
  }

  #finishDrop(): void {
    const drop = this.#drop
    if (drop !== null) {
      this.#setDropRadius(drop, Math.max(drop.radius, drop.target))
      this.#drop = null
    }
  }

  #schedule(): void {
    if (this.#frame !== null) {
      return
    }
    this.#frame = requestAnimationFrame((now) => {
      this.#frame = null
      const growing = this.#growDrop(now)
      const papering = this.#phase._tag === "Papering"
      this.#draw(now)
      if (growing || papering) {
        this.#schedule()
      }
    })
  }

  #paintBlots(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    ctx.scale(this.#scale, this.#scale)
    for (const blot of this.#blots) {
      ctx.beginPath()
      tracePolygon(ctx, blot.points)
      ctx.fillStyle = blot.color
      ctx.fill()
    }
    ctx.restore()
  }

  #paintWater(ctx: CanvasRenderingContext2D): void {
    const width = this.#width
    const height = this.#height
    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, MarblingWater.top)
    gradient.addColorStop(1, MarblingWater.bottom)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    this.#paintBlots(ctx)
    const sheen = ctx.createLinearGradient(0, 0, width, height)
    sheen.addColorStop(0, MarblingWater.sheen)
    sheen.addColorStop(0.35, "rgba(255,255,255,0)")
    sheen.addColorStop(0.7, "rgba(255,255,255,0)")
    sheen.addColorStop(1, "rgba(255,255,255,0.25)")
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, width, height)
  }

  #paintPrint(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = MarblingPaper.sheet
    ctx.fillRect(0, 0, this.#width, this.#height)
    this.#paintBlots(ctx)
    ctx.drawImage(this.#fibres, 0, 0)
  }

  #paintSheetBack(ctx: CanvasRenderingContext2D, top: number, bottom: number): void {
    const size = this.#width
    if (bottom <= top) {
      return
    }
    ctx.save()
    ctx.shadowColor = MarblingPaper.shadow
    ctx.shadowBlur = size * 0.03
    ctx.shadowOffsetY = size * 0.012
    ctx.fillStyle = MarblingPaper.sheet
    ctx.fillRect(0, top, size, bottom - top)
    ctx.restore()
    ctx.drawImage(this.#fibres, 0, top, size, bottom - top, 0, top, size, bottom - top)
    const curl = Math.min(size * 0.08, bottom - top)
    const fold = ctx.createLinearGradient(0, bottom - curl, 0, bottom)
    fold.addColorStop(0, "rgba(255,255,255,0)")
    fold.addColorStop(1, MarblingPaper.edge)
    ctx.fillStyle = fold
    ctx.fillRect(0, bottom - curl, size, curl)
  }

  #paintCursor(ctx: CanvasRenderingContext2D): void {
    const cursor = this.#cursor
    if (cursor === null || (this.#settings.tool === "drop" && !this.#swirling)) {
      return
    }
    ctx.save()
    ctx.scale(this.#scale, this.#scale)
    ctx.strokeStyle = MarblingTool.ring
    ctx.fillStyle = MarblingTool.tine
    ctx.lineWidth = 4
    const offsets =
      this.#settings.tool === "rake"
        ? Array.from(
            { length: config.rake.tines },
            (_, index) => (index - (config.rake.tines - 1) / 2) * config.rake.spacing
          )
        : [0]
    for (const offset of offsets) {
      ctx.beginPath()
      ctx.arc(cursor.x + this.#normal.x * offset, cursor.y + this.#normal.y * offset, 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  #draw(now = performance.now()): void {
    const ctx = this.#ctx
    const size = this.#height
    const phase = this.#phase
    if (phase._tag === "Print") {
      this.#paintPrint(ctx)
      return
    }
    if (phase._tag === "Water") {
      this.#paintWater(ctx)
      this.#paintCursor(ctx)
      return
    }
    const elapsed = now - phase.started
    const down = config.paperDownMs
    const hold = config.paperHoldMs
    const up = config.paperUpMs
    if (elapsed < down) {
      this.#paintWater(ctx)
      const share = easeInOut(elapsed / down)
      this.#paintSheetBack(ctx, -size + share * size, share * size)
    } else if (elapsed < down + hold) {
      this.#paintWater(ctx)
      this.#paintSheetBack(ctx, 0, size)
    } else if (elapsed < down + hold + up) {
      this.#paintPrint(ctx)
      const share = easeInOut((elapsed - down - hold) / up)
      this.#paintSheetBack(ctx, 0, size * (1 - share))
    } else {
      this.#phase = { _tag: "Print" }
      this.#paintPrint(ctx)
      this.#report()
    }
  }
}
