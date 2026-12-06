import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { BubbleFilm, BubblePaper } from "../constants/bubble-print.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import {
  bubbleRadius,
  bubbleTint,
  driftAt,
  foamBubbles,
  hitBubble,
  isPopped,
  makeBubble,
  ringPrint,
  streamCount
} from "../engine/bubble-print.ts"
import type { Bubble, RingPrint } from "../engine/bubble-print.ts"
import type { Point } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"
import type { BubbleSettings, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { PaperToy, paperSurfaces, tracePolygon } from "./paper-toy.ts"
import type { PaperSurfaces } from "./paper-toy.ts"

const config = AppConfig.bubblePrint
const TwoPi = Math.PI * 2

interface LiveBubble {
  bubble: Bubble
  born: number
  held: boolean
  readonly color: string
  readonly gesture: number
}

interface Pop {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly color: string
  readonly born: number
}

export class BubbleBoard extends PaperToy<BubbleSettings, ImageData> {
  readonly #still = reducedMotion()
  #bubbles: Array<LiveBubble> = []
  #pops: Array<Pop> = []
  #growing: LiveBubble | null = null
  #last: Point | null = null
  #travel = 0
  #gesture = 0
  #printed = 0

  static make(options: ToyOptions<BubbleSettings>): Effect.Effect<BubbleBoard, CanvasContextUnavailable> {
    return paperSurfaces(options.width, options.height).pipe(
      Effect.map((surfaces) => new BubbleBoard(options, surfaces))
    )
  }

  private constructor(options: ToyOptions<BubbleSettings>, surfaces: PaperSurfaces) {
    super(options, surfaces, BubblePaper, options.settings.seed, config.undoLimit)
    this.start()
  }

  configure(settings: ToySettings): void {
    if (settings._tag === "Bubble") {
      this.adopt(settings)
    }
  }

  protected capture(): ImageData {
    return this.paintCtx.getImageData(0, 0, this.width, this.height)
  }

  protected restore(snap: ImageData): void {
    this.paintCtx.putImageData(snap, 0, 0)
  }

  #scale(value: number): number {
    return value * this.unit
  }

  #positionOf(live: LiveBubble, now: number): Point {
    if (live.held || this.#still) {
      return { x: live.bubble.x, y: live.bubble.y }
    }
    return driftAt(live.bubble, (now - live.born) / 1000, {
      rise: this.#scale(config.rise),
      wobble: this.#scale(config.wobble)
    })
  }

  #spawn(bubbles: ReadonlyArray<Bubble>, now: number): void {
    for (const bubble of bubbles) {
      this.#bubbles.push({
        bubble,
        born: now,
        held: false,
        color: bubbleTint(this.settings.ink, this.random, config.tint),
        gesture: this.#gesture
      })
    }
    while (this.#bubbles.length > config.maxBubbles) {
      const oldest = this.#bubbles[0]
      if (oldest === undefined) {
        break
      }
      this.#pop(oldest, now)
    }
  }

  #life(): readonly [number, number] {
    return config.lifeMs
  }

  #foam(at: Point, count: number, now: number): void {
    this.#spawn(
      foamBubbles(this.random, at, {
        count,
        spread: this.#scale(config.foamSpread),
        radius: [this.#scale(config.foamRadius[0]), this.#scale(config.foamRadius[1])],
        life: this.#life()
      }),
      now
    )
  }

  #streamBubble(at: Point, now: number): void {
    const [low, high] = config.streamRadius
    this.#spawn([makeBubble(this.random, at, this.#scale(low + this.random() * (high - low)), this.#life())], now)
  }

  protected press(point: Point): void {
    const now = performance.now()
    const placed = this.#bubbles.map((live) => ({ ...this.#positionOf(live, now), r: live.bubble.r }))
    const hit = hitBubble(placed, point)
    const target = this.#bubbles[hit]
    if (target !== undefined) {
      this.#pop(target, now)
      this.#last = null
      return
    }
    this.#gesture++
    this.#last = point
    this.#travel = 0
    if (this.settings.wand === "big") {
      const live: LiveBubble = {
        bubble: makeBubble(this.random, point, this.#scale(config.startRadius), this.#life()),
        born: now,
        held: true,
        color: bubbleTint(this.settings.ink, this.random, config.tint),
        gesture: this.#gesture
      }
      this.#growing = live
      this.#bubbles.push(live)
    } else if (this.settings.wand === "stream") {
      this.#streamBubble(point, now)
    } else {
      this.#foam(point, config.foamCount, now)
    }
  }

  protected drag(point: Point): void {
    const last = this.#last
    if (last === null) {
      return
    }
    const growing = this.#growing
    if (growing !== null) {
      growing.bubble = { ...growing.bubble, x: point.x, y: point.y }
      this.#last = point
      return
    }
    const now = performance.now()
    const gap = this.#scale(this.settings.wand === "foam" ? config.streamGap * 2.2 : config.streamGap)
    this.#travel += Math.hypot(point.x - last.x, point.y - last.y)
    const count = streamCount(this.#travel, gap)
    for (let index = 0; index < count; index++) {
      if (this.settings.wand === "foam") {
        this.#foam(point, Math.ceil(config.foamCount / 2), now)
      } else {
        this.#streamBubble(point, now)
      }
    }
    this.#travel -= count * gap
    this.#last = point
  }

  protected release(): void {
    const growing = this.#growing
    if (growing !== null) {
      growing.held = false
      growing.born = performance.now()
    }
    this.#growing = null
    this.#last = null
  }

  protected override animate(now: number): boolean {
    const growing = this.#growing
    if (growing !== null) {
      const radius = bubbleRadius((now - growing.born) / 1000, {
        startRadius: this.#scale(config.startRadius),
        maxRadius: this.#scale(config.maxRadius),
        growPerSecond: this.#scale(config.growPerSecond)
      })
      growing.bubble = { ...growing.bubble, r: radius }
    }
    for (const live of this.#bubbles.slice()) {
      if (!live.held && isPopped(live.bubble, now - live.born)) {
        this.#pop(live, now)
      }
    }
    this.#pops = this.#pops.filter((pop) => now - pop.born < config.popMs)
    return this.#bubbles.length > 0 || this.#pops.length > 0
  }

  #pop(live: LiveBubble, now: number): void {
    const at = this.#positionOf(live, now)
    this.#bubbles = this.#bubbles.filter((other) => other !== live)
    if (this.#growing === live) {
      this.#growing = null
    }
    if (live.gesture !== this.#printed) {
      this.remember()
      this.#printed = live.gesture
      this.strokes++
      this.report()
    }
    this.#print(at, live.bubble.r, live.color, ringPrint(this.random, live.bubble.r))
    if (!this.#still) {
      this.#pops.push({ x: at.x, y: at.y, r: live.bubble.r, color: live.color, born: now })
    }
  }

  #print(at: Point, r: number, color: string, print: RingPrint): void {
    const ctx = this.paintCtx
    const steps = print.radii.length
    const outline = (scale: number) =>
      print.radii.map((radius, index) => {
        const angle = (index / steps) * TwoPi
        return { x: at.x + Math.cos(angle) * radius * scale, y: at.y + Math.sin(angle) * radius * scale }
      })
    ctx.save()
    ctx.globalCompositeOperation = "multiply"
    ctx.fillStyle = color
    ctx.strokeStyle = color
    ctx.globalAlpha = print.film
    ctx.beginPath()
    tracePolygon(ctx, outline(1))
    ctx.fill()
    ctx.shadowColor = color
    ctx.shadowBlur = Math.max(2, r * 0.12)
    ctx.globalAlpha = 0.8
    ctx.lineWidth = Math.max(1.5 * this.unit, r * 0.065)
    ctx.beginPath()
    tracePolygon(ctx, outline(1))
    ctx.stroke()
    ctx.globalAlpha = 0.32
    ctx.lineWidth = Math.max(1, r * 0.03)
    ctx.beginPath()
    tracePolygon(ctx, outline(print.inner))
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 0.75
    for (const dot of print.dots) {
      ctx.beginPath()
      ctx.arc(at.x + dot.x, at.y + dot.y, dot.r, 0, TwoPi)
      ctx.fill()
    }
    ctx.restore()
  }

  protected override settle(): void {
    const now = performance.now()
    for (const live of this.#bubbles.slice()) {
      this.#pop(live, now)
    }
    this.#pops = []
  }

  protected override halt(): void {
    this.#bubbles = []
    this.#pops = []
    this.#growing = null
    this.#last = null
  }

  protected override overlay(ctx: CanvasRenderingContext2D, now: number): void {
    for (const pop of this.#pops) {
      const t = (now - pop.born) / config.popMs
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.strokeStyle = BubbleFilm.shine
      ctx.lineWidth = Math.max(1, pop.r * 0.04)
      ctx.beginPath()
      ctx.arc(pop.x, pop.y, pop.r * (1 + t * 0.35), 0, TwoPi)
      ctx.stroke()
      ctx.fillStyle = pop.color
      for (let index = 0; index < 8; index++) {
        const angle = (index / 8) * TwoPi + pop.r
        const reach = pop.r * (1 + t * 0.6)
        ctx.beginPath()
        ctx.arc(
          pop.x + Math.cos(angle) * reach,
          pop.y + Math.sin(angle) * reach,
          Math.max(1, pop.r * 0.05 * (1 - t)),
          0,
          TwoPi
        )
        ctx.fill()
      }
      ctx.restore()
    }
    for (const live of this.#bubbles) {
      this.#drawBubble(ctx, live, now)
    }
  }

  #drawBubble(ctx: CanvasRenderingContext2D, live: LiveBubble, now: number): void {
    const at = this.#positionOf(live, now)
    const r = live.bubble.r
    const wobble = this.#still ? 0 : Math.sin(now / 140 + live.bubble.phase) * 0.035
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.scale(1 + wobble, 1 - wobble)
    ctx.shadowColor = BubbleFilm.shadow
    ctx.shadowBlur = r * 0.25
    ctx.shadowOffsetY = r * 0.12
    const film = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r)
    film.addColorStop(0, BubbleFilm.glow)
    film.addColorStop(0.75, "rgba(255, 255, 255, 0.06)")
    film.addColorStop(1, live.color)
    ctx.globalAlpha = 0.55
    ctx.fillStyle = film
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TwoPi)
    ctx.fill()
    ctx.shadowColor = "transparent"
    ctx.globalAlpha = BubbleFilm.rimAlpha
    ctx.lineWidth = Math.max(1.5, r * 0.055)
    ctx.strokeStyle = this.#rim(ctx, now, live.bubble.phase)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.97, 0, TwoPi)
    ctx.stroke()
    ctx.globalAlpha = 0.9
    ctx.strokeStyle = BubbleFilm.shine
    ctx.lineCap = "round"
    ctx.lineWidth = Math.max(1.5, r * 0.08)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.72, Math.PI * 1.08, Math.PI * 1.42)
    ctx.stroke()
    ctx.fillStyle = BubbleFilm.shine
    ctx.beginPath()
    ctx.arc(r * 0.42, -r * 0.5, Math.max(1, r * 0.07), 0, TwoPi)
    ctx.fill()
    ctx.restore()
  }

  #rim(ctx: CanvasRenderingContext2D, now: number, phase: number): CanvasGradient | string {
    if (typeof ctx.createConicGradient !== "function") {
      return BubbleFilm.rim[1]
    }
    const gradient = ctx.createConicGradient(phase + (this.#still ? 0 : now / 900), 0, 0)
    BubbleFilm.rim.forEach((color, index) => gradient.addColorStop(index / (BubbleFilm.rim.length - 1), color))
    return gradient
  }
}
