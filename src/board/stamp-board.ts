import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { StampGhost, StampPaper } from "../constants/stamp-prints.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import type { Point } from "../engine/geometry.ts"
import {
  grainSpots,
  inkAfterStamp,
  roughen,
  stampLines,
  stampOutline,
  stampsAlong,
  stampTilt
} from "../engine/stamp-prints.ts"
import type { StampShape } from "../engine/stamp-prints.ts"
import { reducedMotion } from "../platform/motion.ts"
import type { StampSettings, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { context2d } from "./canvas-context.ts"
import { makeCanvas, PaperToy, paperSurfaces, tracePolygon } from "./paper-toy.ts"
import type { PaperSurfaces } from "./paper-toy.ts"

const config = AppConfig.stampPrints
const TwoPi = Math.PI * 2

const ShapeScale: Readonly<Record<StampShape, number>> = {
  leaf: 1.15,
  apple: 1,
  lemon: 0.95,
  star: 0.95,
  heart: 0.9,
  circle: 0.85
}

interface Thump {
  readonly x: number
  readonly y: number
  readonly size: number
  readonly born: number
}

export class StampBoard extends PaperToy<StampSettings, ImageData> {
  readonly #still = reducedMotion()
  readonly #print: HTMLCanvasElement
  readonly #printCtx: CanvasRenderingContext2D
  #load = 1
  #last: Point | null = null
  #thumps: Array<Thump> = []

  static make(options: ToyOptions<StampSettings>): Effect.Effect<StampBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const surfaces = yield* paperSurfaces(options.width, options.height)
      const side = Math.ceil((Math.sqrt(options.width * options.height) / 1000) * config.size * 3.2)
      const print = makeCanvas(side, side)
      const printCtx = yield* context2d(print)
      return new StampBoard(options, surfaces, print, printCtx)
    })
  }

  private constructor(
    options: ToyOptions<StampSettings>,
    surfaces: PaperSurfaces,
    print: HTMLCanvasElement,
    printCtx: CanvasRenderingContext2D
  ) {
    super(options, surfaces, StampPaper, options.settings.seed, config.undoLimit)
    this.#print = print
    this.#printCtx = printCtx
    this.start()
  }

  configure(settings: ToySettings): void {
    if (settings._tag !== "Stamp") {
      return
    }
    if (settings.dips !== this.settings.dips || settings.ink !== this.settings.ink) {
      this.#load = 1
    }
    this.adopt(settings)
  }

  protected capture(): ImageData {
    return this.paintCtx.getImageData(0, 0, this.width, this.height)
  }

  protected restore(snap: ImageData): void {
    this.paintCtx.putImageData(snap, 0, 0)
  }

  #size(): number {
    return config.size * this.unit * ShapeScale[this.settings.shape]
  }

  protected press(point: Point): void {
    this.remember()
    this.strokes++
    this.report()
    this.#stamp(point)
    this.#last = point
  }

  protected drag(point: Point): void {
    const last = this.#last
    if (last === null) {
      return
    }
    const along = stampsAlong(last, point, this.#size() * config.spacing)
    for (const spot of along) {
      this.#stamp(spot)
      this.#last = spot
    }
  }

  protected release(): void {
    this.#last = null
  }

  #stamp(at: Point): void {
    const size = this.#size()
    const ctx = this.#printCtx
    const side = this.#print.width
    const scale = Math.min(size, side / 2.6)
    const outline = roughen(stampOutline(this.settings.shape), this.random, config.roughness)
    const load = this.#load
    ctx.save()
    ctx.clearRect(0, 0, side, side)
    ctx.translate(side / 2, side / 2)
    ctx.rotate(stampTilt(this.random, config.tilt))
    ctx.scale(scale, scale)
    ctx.fillStyle = this.settings.ink
    ctx.strokeStyle = this.settings.ink
    ctx.globalAlpha = 0.5 + 0.42 * load
    ctx.beginPath()
    tracePolygon(ctx, outline)
    ctx.fill()
    ctx.globalAlpha = 0.3 + 0.25 * load
    ctx.lineWidth = 0.05
    ctx.lineJoin = "round"
    ctx.stroke()
    ctx.globalCompositeOperation = "destination-out"
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    for (const line of stampLines(this.settings.shape)) {
      ctx.globalAlpha = 0.85
      ctx.lineWidth = line.width * (0.8 + this.random() * 0.4)
      ctx.beginPath()
      line.points.forEach((point, index) => {
        const x = point.x + (this.random() - 0.5) * 0.015
        const y = point.y + (this.random() - 0.5) * 0.015
        if (index === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      })
      ctx.stroke()
    }
    for (let blot = 0; blot < 5; blot++) {
      ctx.globalAlpha = 0.08 + (1 - load) * 0.25
      ctx.beginPath()
      ctx.arc((this.random() - 0.5) * 1.2, (this.random() - 0.5) * 1.2, 0.15 + this.random() * 0.3, 0, TwoPi)
      ctx.fill()
    }
    for (const spot of grainSpots(this.random, load, config.grain)) {
      ctx.globalAlpha = spot.a
      ctx.beginPath()
      ctx.arc(spot.x, spot.y, spot.r, 0, TwoPi)
      ctx.fill()
    }
    ctx.restore()
    const paint = this.paintCtx
    paint.save()
    paint.globalCompositeOperation = "multiply"
    paint.drawImage(this.#print, at.x - side / 2, at.y - side / 2)
    paint.restore()
    this.#load = inkAfterStamp(load, config)
    if (!this.#still) {
      this.#thumps.push({ x: at.x, y: at.y, size, born: performance.now() })
    }
  }

  protected override halt(): void {
    this.#thumps = []
    this.#last = null
  }

  protected override animate(now: number): boolean {
    this.#thumps = this.#thumps.filter((thump) => now - thump.born < 260)
    return this.#thumps.length > 0
  }

  protected override overlay(ctx: CanvasRenderingContext2D, now: number): void {
    for (const thump of this.#thumps) {
      const t = (now - thump.born) / 260
      ctx.save()
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = StampGhost.edge
      ctx.fillStyle = StampGhost.fill
      ctx.lineWidth = 4 * this.unit
      ctx.beginPath()
      ctx.arc(thump.x, thump.y, thump.size * (1.05 + t * 0.3), 0, TwoPi)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
}
