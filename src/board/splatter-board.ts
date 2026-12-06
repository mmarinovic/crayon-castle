import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { SplatterBrush, SplatterPaper } from "../constants/splatter.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import type { Point } from "../engine/geometry.ts"
import { flickDrops, flickPower, splatShape, throwAngle } from "../engine/splatter.ts"
import type { BrushRules, Drop, FlickRules } from "../engine/splatter.ts"
import { reducedMotion } from "../platform/motion.ts"
import type { SplatterSettings, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { PaperToy, paperSurfaces, tracePolygon } from "./paper-toy.ts"
import type { PaperSurfaces } from "./paper-toy.ts"

const config = AppConfig.splatter
const TwoPi = Math.PI * 2

interface Flying {
  readonly drop: Drop
  readonly origin: Point
  readonly color: string
  readonly born: number
}

interface Aim {
  readonly origin: Point
  current: Point
}

export class SplatterBoard extends PaperToy<SplatterSettings, ImageData> {
  readonly #still = reducedMotion()
  #flying: Array<Flying> = []
  #aim: Aim | null = null

  static make(options: ToyOptions<SplatterSettings>): Effect.Effect<SplatterBoard, CanvasContextUnavailable> {
    return paperSurfaces(options.width, options.height).pipe(
      Effect.map((surfaces) => new SplatterBoard(options, surfaces))
    )
  }

  private constructor(options: ToyOptions<SplatterSettings>, surfaces: PaperSurfaces) {
    super(options, surfaces, SplatterPaper, options.settings.seed, config.undoLimit)
    this.start()
  }

  configure(settings: ToySettings): void {
    if (settings._tag === "Splatter") {
      this.adopt(settings)
    }
  }

  protected capture(): ImageData {
    return this.paintCtx.getImageData(0, 0, this.width, this.height)
  }

  protected restore(snap: ImageData): void {
    this.paintCtx.putImageData(snap, 0, 0)
  }

  #rules(): FlickRules {
    return {
      minPull: config.minPull * this.unit,
      maxPull: config.maxPull * this.unit,
      reach: config.reach * this.unit,
      dabRadius: config.dabRadius * this.unit
    }
  }

  #brush(): BrushRules {
    const brush = config.brushes[this.settings.brush]
    return {
      count: brush.count,
      size: [brush.size[0] * this.unit, brush.size[1] * this.unit],
      spread: brush.spread,
      dab: brush.dab
    }
  }

  protected press(point: Point): void {
    this.#aim = { origin: point, current: point }
  }

  protected drag(point: Point): void {
    if (this.#aim !== null) {
      this.#aim.current = point
    }
  }

  protected release(point: Point, finished: boolean): void {
    const aim = this.#aim
    this.#aim = null
    if (aim === null || !finished) {
      return
    }
    const pull = { x: point.x - aim.origin.x, y: point.y - aim.origin.y }
    const drops = flickDrops(this.random, aim.origin, pull, this.#brush(), this.#rules(), {
      width: this.width,
      height: this.height
    })
    this.remember()
    this.strokes++
    this.report()
    const now = performance.now()
    for (const drop of drops) {
      this.#flying.push({ drop, origin: aim.origin, color: this.settings.ink, born: now })
    }
    if (this.#still) {
      this.settle()
    }
  }

  #progress(flying: Flying, now: number): number {
    return (now - flying.born - flying.drop.delay * config.flightMs * 0.7) / config.flightMs
  }

  protected override animate(now: number): boolean {
    const landed = this.#flying.filter((flying) => this.#progress(flying, now) >= 1)
    if (landed.length > 0) {
      this.#flying = this.#flying.filter((flying) => !landed.includes(flying))
      for (const flying of landed) {
        this.#land(flying)
      }
    }
    return this.#flying.length > 0
  }

  #land({ drop, color }: Flying): void {
    const ctx = this.paintCtx
    const shape = splatShape(this.random, drop.stretch)
    const steps = shape.radii.length
    const squash = Math.sqrt(drop.stretch)
    const points = shape.radii.map((radius, index) => {
      const angle = (index / steps) * TwoPi
      return { x: Math.cos(angle) * radius * drop.r * squash, y: (Math.sin(angle) * radius * drop.r) / squash }
    })
    ctx.save()
    ctx.translate(drop.x, drop.y)
    ctx.rotate(drop.angle)
    ctx.fillStyle = color
    ctx.globalAlpha = 0.94
    ctx.beginPath()
    tracePolygon(ctx, points)
    for (const bead of shape.beads) {
      const x = bead.x * drop.r * squash
      const y = bead.y * drop.r
      ctx.moveTo(x + bead.r * drop.r, y)
      ctx.arc(x, y, bead.r * drop.r, 0, TwoPi)
    }
    ctx.fill()
    if (drop.r > 8 * this.unit) {
      ctx.globalAlpha = 0.18
      ctx.fillStyle = "#ffffff"
      ctx.beginPath()
      ctx.ellipse(-drop.r * 0.25, -drop.r * 0.3, drop.r * 0.35 * squash, drop.r * 0.18, 0, 0, TwoPi)
      ctx.fill()
    }
    ctx.restore()
  }

  protected override settle(): void {
    const flying = this.#flying
    this.#flying = []
    for (const item of flying) {
      this.#land(item)
    }
  }

  protected override halt(): void {
    this.#flying = []
    this.#aim = null
  }

  protected override overlay(ctx: CanvasRenderingContext2D, now: number): void {
    for (const flying of this.#flying) {
      const t = this.#progress(flying, now)
      if (t < 0) {
        continue
      }
      const x = flying.origin.x + (flying.drop.x - flying.origin.x) * t
      const y = flying.origin.y + (flying.drop.y - flying.origin.y) * t - Math.sin(t * Math.PI) * 30 * this.unit
      ctx.fillStyle = flying.color
      ctx.beginPath()
      ctx.arc(x, y, Math.max(1, flying.drop.r * 0.6), 0, TwoPi)
      ctx.fill()
    }
    const aim = this.#aim
    if (aim !== null) {
      this.#drawAim(ctx, aim)
    }
  }

  #drawAim(ctx: CanvasRenderingContext2D, aim: Aim): void {
    const pull = { x: aim.current.x - aim.origin.x, y: aim.current.y - aim.origin.y }
    const power = flickPower(pull, this.#rules())
    const angle = power > 0 ? throwAngle(pull) : -Math.PI / 4
    const unit = this.unit
    ctx.save()
    if (power > 0) {
      const length = (90 + power * 260) * unit
      ctx.strokeStyle = SplatterBrush.aim
      ctx.lineWidth = 6 * unit
      ctx.lineCap = "round"
      ctx.setLineDash([2 * unit, 18 * unit])
      ctx.beginPath()
      ctx.moveTo(aim.origin.x, aim.origin.y)
      const tip = { x: aim.origin.x + Math.cos(angle) * length, y: aim.origin.y + Math.sin(angle) * length }
      ctx.lineTo(tip.x, tip.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(tip.x + Math.cos(angle + 2.5) * 34 * unit, tip.y + Math.sin(angle + 2.5) * 34 * unit)
      ctx.lineTo(tip.x, tip.y)
      ctx.lineTo(tip.x + Math.cos(angle - 2.5) * 34 * unit, tip.y + Math.sin(angle - 2.5) * 34 * unit)
      ctx.stroke()
    }
    ctx.strokeStyle = SplatterBrush.ring
    ctx.lineWidth = 3 * unit
    ctx.beginPath()
    ctx.arc(aim.origin.x, aim.origin.y, (config.minPull + 6) * unit, 0, TwoPi)
    ctx.stroke()
    const back = angle + Math.PI
    const bend = 1 + power * 0.25
    ctx.translate(aim.origin.x, aim.origin.y)
    ctx.rotate(back)
    ctx.lineJoin = "round"
    ctx.lineWidth = 4 * unit
    ctx.strokeStyle = SplatterBrush.handleEdge
    ctx.fillStyle = this.settings.ink
    ctx.beginPath()
    ctx.moveTo(-8 * unit, 0)
    ctx.quadraticCurveTo(20 * unit, -22 * unit * bend, 52 * unit, -16 * unit)
    ctx.lineTo(52 * unit, 16 * unit)
    ctx.quadraticCurveTo(20 * unit, 22 * unit * bend, -8 * unit, 0)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = SplatterBrush.ferrule
    ctx.beginPath()
    ctx.rect(52 * unit, -15 * unit, 30 * unit, 30 * unit)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = SplatterBrush.handle
    ctx.beginPath()
    ctx.moveTo(82 * unit, -11 * unit)
    ctx.lineTo(200 * unit, -7 * unit)
    ctx.arc(200 * unit, 0, 7 * unit, -Math.PI / 2, Math.PI / 2)
    ctx.lineTo(82 * unit, 11 * unit)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}
