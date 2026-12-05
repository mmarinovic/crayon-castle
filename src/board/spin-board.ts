import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { SpinPrint, SpinTable } from "../constants/spin-art.ts"
import { approach, cardOutline, labToCard, omegaFor, splatPushes, streak } from "../engine/spin-art.ts"
import type { Point, StreakPoint } from "../engine/spin-art.ts"
import type { PaintToy, SpinSettings, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { historyLimit } from "../engine/history.ts"
import { seededRandom } from "../engine/random.ts"
import { pointInPolygon, clamp } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"

const config = AppConfig.spinArt

interface Particle {
  readonly path: ReadonlyArray<StreakPoint>
  readonly color: string
  readonly born: number
  drawn: number
}

interface SpinSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly backdrop: HTMLCanvasElement
  readonly paint: HTMLCanvasElement
  readonly paintCtx: CanvasRenderingContext2D
}

const context = (
  canvas: HTMLCanvasElement,
  frequent = false
): Effect.Effect<CanvasRenderingContext2D, CanvasContextUnavailable> =>
  context2d(canvas, { willReadFrequently: frequent })

const trace = (ctx: CanvasRenderingContext2D, points: ReadonlyArray<Point>, offset: number) => {
  ctx.beginPath()
  points.forEach((point, index) =>
    index === 0 ? ctx.moveTo(point.x + offset, point.y + offset) : ctx.lineTo(point.x + offset, point.y + offset)
  )
  ctx.closePath()
}

const TwoPi = Math.PI * 2

const drawBackdrop = (ctx: CanvasRenderingContext2D, size: number): void => {
  ctx.fillStyle = SpinTable.backdrop
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = SpinTable.backdropDots
  const gap = size / 14
  for (let x = gap / 2; x < size; x += gap) {
    for (let y = gap / 2; y < size; y += gap) {
      ctx.beginPath()
      ctx.arc(x, y, size * 0.006, 0, TwoPi)
      ctx.fill()
    }
  }
}

const paintBackdrop = (size: number): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> =>
  Effect.gen(function* () {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const ctx = yield* context(canvas)
    drawBackdrop(ctx, size)
    return canvas
  })

export class SpinBoard implements PaintToy {
  readonly #size: number
  readonly #scale: number
  readonly #host: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #backdrop: HTMLCanvasElement
  readonly #paint: HTMLCanvasElement
  readonly #paintCtx: CanvasRenderingContext2D
  readonly #cardRadius: number
  readonly #onChange: ToyOptions<SpinSettings>["onChange"]
  readonly #listeners = new AbortController()
  readonly #random = seededRandom(Date.now() % 100_000)
  readonly #still = reducedMotion()
  #settings: SpinSettings
  #outline: ReadonlyArray<Point>
  #history: Array<ImageData> = []
  #particles: Array<Particle> = []
  #strokes = 0
  #angle = 0
  #omega = 0
  #ready = false
  #pointer: number | null = null
  #finger: Point | null = null
  #lastDrip = 0
  #frame: number | null = null
  #lastFrame = 0

  static make(options: ToyOptions<SpinSettings>): Effect.Effect<SpinBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = options.width
      canvas.className = "absolute inset-0 size-full"
      const ctx = yield* context(canvas)
      const backdrop = yield* paintBackdrop(options.width)
      const paint = document.createElement("canvas")
      paint.width = paint.height = Math.round(config.card * options.width) * 2
      const paintCtx = yield* context(paint, true)
      return new SpinBoard(options, { canvas, ctx, backdrop, paint, paintCtx })
    })
  }

  private constructor(options: ToyOptions<SpinSettings>, surfaces: SpinSurfaces) {
    this.#size = options.width
    this.#scale = options.width / config.scene
    this.#host = options.host
    this.#settings = options.settings
    this.#onChange = options.onChange
    this.#canvas = surfaces.canvas
    this.#ctx = surfaces.ctx
    this.#backdrop = surfaces.backdrop
    this.#cardRadius = Math.round(config.card * options.width)
    this.#paint = surfaces.paint
    this.#paintCtx = surfaces.paintCtx
    this.#outline = cardOutline(options.settings.shape, this.#cardRadius)
    this.#host.prepend(this.#canvas)
    const signal = this.#listeners.signal
    this.#host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    this.#host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    this.#host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    this.#host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    this.#host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
    this.#schedule()
    this.#report()
  }

  configure(settings: ToySettings): void {
    if (settings._tag !== "Spin") {
      return
    }
    const previous = this.#settings
    this.#settings = settings
    if (previous.shape !== settings.shape) {
      this.#outline = cardOutline(settings.shape, this.#cardRadius)
    }
    if (!settings.revealed && previous.revealed) {
      this.#ready = false
      this.#report()
    }
    this.#schedule()
  }

  undo(): void {
    const image = this.#history.pop()
    if (image === undefined) {
      return
    }
    this.#particles = []
    this.#paintCtx.putImageData(image, 0, 0)
    this.#strokes = Math.max(0, this.#strokes - 1)
    this.#report()
    this.#schedule()
  }

  clear(): void {
    this.#particles = []
    this.#history = []
    this.#strokes = 0
    this.#paintCtx.clearRect(0, 0, this.#paint.width, this.#paint.height)
    this.#report()
    this.#schedule()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = this.#size
    return context(canvas).pipe(
      Effect.map((ctx) => {
        this.#flushParticles()
        ctx.fillStyle = SpinPrint.paper
        ctx.fillRect(0, 0, this.#size, this.#size)
        const fit = (this.#size * 0.46) / this.#cardRadius
        ctx.save()
        ctx.translate(this.#size / 2, this.#size / 2)
        ctx.scale(fit, fit)
        this.#paintCard(ctx, SpinPrint.edge)
        ctx.restore()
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
    this.#onChange({ undoable: this.#history.length, strokes: this.#strokes, ready: this.#ready })
  }

  #toLab(event: PointerEvent): Point {
    const rect = this.#host.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * this.#size,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * this.#size
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0 || this.#settings.revealed) {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    this.#finger = this.#toLab(event)
    const before = this.#paintCtx.getImageData(0, 0, this.#paint.width, this.#paint.height)
    this.#history.push(before)
    while (this.#history.length > historyLimit(config.undoLimit, before.data.byteLength)) {
      this.#history.shift()
    }
    this.#strokes++
    const now = performance.now()
    if (this.#settings.drop === "splat") {
      this.#splat(this.#finger, now)
    } else {
      this.#drip(this.#finger, now)
    }
    this.#lastDrip = now
    this.#report()
    this.#schedule()
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    event.preventDefault()
    this.#finger = this.#toLab(event)
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    this.#finger = null
  }

  #omegaNow(): number {
    return this.#still ? this.#omega || omegaFor(this.#settings.speed, config.slow, config.fast) : this.#omega
  }

  #cardPoint(lab: Point): Point {
    return labToCard(lab, this.#still ? 0 : this.#angle)
  }

  #drip(lab: Point, now: number): void {
    const jitter = 4 * this.#scale
    const card = this.#cardPoint({
      x: lab.x + (this.#random() - 0.5) * jitter,
      y: lab.y + (this.#random() - 0.5) * jitter
    })
    if (!pointInPolygon(card, this.#outline)) {
      return
    }
    this.#launch(card, now, config.dripWidth * this.#scale * (0.8 + this.#random() * 0.4), undefined)
  }

  #splat(lab: Point, now: number): void {
    const card = this.#cardPoint(lab)
    const blob = config.splatBlob * this.#scale
    this.#withClip(() => {
      this.#paintCtx.fillStyle = this.#settings.ink
      this.#paintCtx.beginPath()
      this.#paintCtx.arc(card.x + this.#cardRadius, card.y + this.#cardRadius, blob, 0, TwoPi)
      this.#paintCtx.fill()
    })
    const pushes = splatPushes(config.splatCount, config.splatPush * this.#scale, Math.floor(this.#random() * 1e6))
    for (const push of pushes) {
      const start = {
        x: card.x + (push.x / (config.splatPush * this.#scale)) * blob * 0.7,
        y: card.y + (push.y / (config.splatPush * this.#scale)) * blob * 0.7
      }
      this.#launch(start, now, config.splatWidth * this.#scale * (0.5 + this.#random() * 0.5), push)
    }
  }

  #launch(start: Point, now: number, width: number, push: Point | undefined): void {
    const path = streak(start, {
      omega: this.#omegaNow(),
      fling: config.fling,
      drag: config.drag,
      duration: config.streakSeconds,
      steps: config.steps,
      width,
      limit: this.#cardRadius * 1.6,
      push: push ?? { x: 0, y: 0 }
    })
    const particle: Particle = { path, color: this.#settings.ink, born: now, drawn: 0 }
    this.#particles.push(particle)
    this.#advance(particle, this.#still ? Number.POSITIVE_INFINITY : now)
  }

  #withClip(draw: () => void): void {
    const ctx = this.#paintCtx
    ctx.save()
    trace(ctx, this.#outline, this.#cardRadius)
    ctx.clip()
    draw()
    ctx.restore()
  }

  #advance(particle: Particle, now: number): boolean {
    const last = particle.path.length - 1
    const target = Math.min(last, Math.floor(((now - particle.born) / (config.streakSeconds * 1000)) * config.steps))
    if (particle.drawn === 0 && target >= 0) {
      const first = particle.path[0]
      if (first) {
        this.#withClip(() => {
          this.#paintCtx.fillStyle = particle.color
          this.#paintCtx.beginPath()
          this.#paintCtx.arc(first.x + this.#cardRadius, first.y + this.#cardRadius, first.width * 0.75, 0, TwoPi)
          this.#paintCtx.fill()
        })
      }
    }
    if (target > particle.drawn) {
      this.#withClip(() => {
        const ctx = this.#paintCtx
        ctx.strokeStyle = particle.color
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        for (let index = Math.max(1, particle.drawn + 1); index <= target; index++) {
          const from = particle.path[index - 1]
          const to = particle.path[index]
          if (!from || !to) {
            continue
          }
          ctx.lineWidth = Math.max(1, to.width)
          ctx.beginPath()
          ctx.moveTo(from.x + this.#cardRadius, from.y + this.#cardRadius)
          ctx.lineTo(to.x + this.#cardRadius, to.y + this.#cardRadius)
          ctx.stroke()
        }
      })
      particle.drawn = target
    }
    return particle.drawn < last
  }

  #flushParticles(): void {
    for (const particle of this.#particles) {
      this.#advance(particle, Number.POSITIVE_INFINITY)
    }
    this.#particles = []
  }

  #schedule(): void {
    if (this.#frame !== null) {
      return
    }
    this.#lastFrame = performance.now()
    this.#frame = requestAnimationFrame((now) => this.#tick(now))
  }

  #tick(now: number): void {
    this.#frame = null
    const seconds = clamp((now - this.#lastFrame) / 1000, 0, 0.05)
    this.#lastFrame = now
    const revealed = this.#settings.revealed
    const target = revealed ? 0 : omegaFor(this.#settings.speed, config.slow, config.fast)
    if (this.#still) {
      this.#omega = target
    } else if (revealed && this.#omega < config.settleSpeed) {
      const turns = this.#angle / TwoPi
      const upright = (this.#omega > 0.05 ? Math.ceil(turns - 1e-6) : Math.round(turns)) * TwoPi
      const left = upright - this.#angle
      const speed = Math.max(
        config.settleMin,
        Math.min(Math.max(this.#omega, config.settleSpeed), Math.abs(left) * config.revealRate)
      )
      this.#omega = left > 0 ? speed : 0
      this.#angle = Math.abs(left) <= speed * seconds ? 0 : this.#angle + Math.sign(left) * speed * seconds
      if (this.#angle === 0) {
        this.#omega = 0
      }
    } else {
      this.#omega = approach(this.#omega, target, revealed ? config.revealRate : config.spinRate, seconds)
      this.#angle = (this.#angle + this.#omega * seconds) % (TwoPi * 1000)
    }
    if (this.#finger && this.#settings.drop === "drip" && now - this.#lastDrip >= config.dripMs) {
      this.#drip(this.#finger, now)
      this.#lastDrip = now
    }
    this.#particles = this.#particles.filter((particle) => this.#advance(particle, now))
    this.#draw(now)
    const settled = revealed && this.#angle === 0 && this.#particles.length === 0
    if (settled && !this.#ready) {
      this.#ready = true
      this.#report()
    }
    const busy = !settled || this.#finger !== null
    if (
      busy &&
      (this.#omega !== 0 || target !== 0 || this.#particles.length > 0 || this.#finger !== null || revealed)
    ) {
      this.#schedule()
    }
  }

  #paintCard(ctx: CanvasRenderingContext2D, edge: string): void {
    ctx.save()
    trace(ctx, this.#outline, 0)
    ctx.fillStyle = SpinTable.card
    ctx.fill()
    ctx.clip()
    ctx.drawImage(this.#paint, -this.#cardRadius, -this.#cardRadius)
    ctx.restore()
    trace(ctx, this.#outline, 0)
    ctx.strokeStyle = edge
    ctx.lineWidth = Math.max(2, this.#cardRadius * 0.02)
    ctx.lineJoin = "round"
    ctx.stroke()
  }

  #draw(now: number): void {
    const ctx = this.#ctx
    const size = this.#size
    const half = size / 2
    const table = config.turntable * size
    ctx.drawImage(this.#backdrop, 0, 0)
    ctx.save()
    ctx.translate(half, half)
    ctx.fillStyle = SpinTable.shadow
    ctx.beginPath()
    ctx.arc(size * 0.012, size * 0.018, table, 0, TwoPi)
    ctx.fill()
    ctx.fillStyle = SpinTable.rim
    ctx.beginPath()
    ctx.arc(0, 0, table, 0, TwoPi)
    ctx.fill()
    ctx.fillStyle = SpinTable.platter
    ctx.beginPath()
    ctx.arc(0, 0, table * 0.965, 0, TwoPi)
    ctx.fill()
    const turn = this.#still ? 0 : this.#angle
    ctx.save()
    ctx.rotate(turn)
    ctx.strokeStyle = SpinTable.platterRing
    ctx.lineWidth = size * 0.004
    for (let ring = 0.55; ring < 0.96; ring += 0.08) {
      ctx.beginPath()
      ctx.arc(0, 0, table * ring, 0, TwoPi)
      ctx.stroke()
    }
    ctx.fillStyle = SpinTable.pin
    for (let mark = 0; mark < 12; mark++) {
      const angle = (mark / 12) * TwoPi
      ctx.beginPath()
      ctx.arc(Math.cos(angle) * table * 0.92, Math.sin(angle) * table * 0.92, size * 0.008, 0, TwoPi)
      ctx.fill()
    }
    this.#paintCard(ctx, SpinTable.cardEdge)
    ctx.restore()
    const blur = Math.min(1, Math.abs(this.#omega) / config.fast)
    if (blur > 0.2 && !this.#still) {
      ctx.strokeStyle = SpinTable.motion
      ctx.lineCap = "round"
      ctx.lineWidth = size * 0.006
      for (let arc = 0; arc < 3; arc++) {
        const start = this.#angle * 0.35 + (arc * TwoPi) / 3
        ctx.globalAlpha = blur * 0.7
        ctx.beginPath()
        ctx.arc(0, 0, table * 1.03, start, start + 0.5)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
    ctx.fillStyle = SpinTable.rim
    ctx.beginPath()
    ctx.arc(0, 0, size * 0.03, 0, TwoPi)
    ctx.fill()
    ctx.fillStyle = SpinTable.pin
    ctx.beginPath()
    ctx.arc(0, 0, size * 0.018, 0, TwoPi)
    ctx.fill()
    ctx.restore()
    const finger = this.#finger
    if (finger) {
      const x = finger.x + half
      const y = finger.y + half
      const radius = (this.#settings.drop === "splat" ? 30 : 16) * this.#scale
      const wobble = 1 + Math.sin(now / 70) * 0.08
      ctx.fillStyle = this.#settings.ink
      ctx.strokeStyle = SpinTable.rim
      ctx.lineWidth = Math.max(2, size * 0.005)
      ctx.beginPath()
      ctx.moveTo(x, y - radius * 2.1 * wobble)
      ctx.bezierCurveTo(x + radius * 1.2, y - radius * 0.6, x + radius, y + radius, x, y + radius)
      ctx.bezierCurveTo(x - radius, y + radius, x - radius * 1.2, y - radius * 0.6, x, y - radius * 2.1 * wobble)
      ctx.fill()
      ctx.stroke()
    }
  }
}
