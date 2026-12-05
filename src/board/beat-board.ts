import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import { BeatBloomCenter, BeatGuide, BeatPaper, BeatRing } from "../constants/beat-painter.ts"
import {
  beatInBar,
  beatIndexAt,
  beatPhase,
  growth,
  judgeTap,
  nearestBeat,
  petalsFor,
  pulse
} from "../engine/beat-painter.ts"
import type { BeatClock, TapKind } from "../engine/beat-painter.ts"
import { seeded } from "../engine/freeze-paint.ts"
import type { PaintToy } from "../services/paint-toys.ts"
import { reducedMotion } from "../platform/motion.ts"
import { shadeHex } from "../engine/color.ts"

const config = AppConfig.beatPainter
const TwoPi = Math.PI * 2

export type BeatBoardEvent =
  | { readonly _tag: "Changed"; readonly strokes: number }
  | { readonly _tag: "Beat"; readonly index: number }
  | { readonly _tag: "Tapped"; readonly kind: TapKind; readonly beat: number }

interface Splat {
  readonly kind: TapKind
  readonly x: number
  readonly y: number
  readonly color: string
  readonly beat: number
  readonly accent: boolean
  readonly born: number
}

export interface BeatBoardOptions {
  readonly host: HTMLElement
  readonly width: number
  readonly height: number
  readonly ink: string
  readonly onEvent: (event: BeatBoardEvent) => void
}

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

interface BeatSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly cache: HTMLCanvasElement
  readonly cacheCtx: CanvasRenderingContext2D
}

const paintPaper = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
  const paper = ctx.createLinearGradient(0, 0, 0, height)
  paper.addColorStop(0, BeatPaper.top)
  paper.addColorStop(1, BeatPaper.bottom)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  const random = seeded(17)
  ctx.fillStyle = BeatPaper.grain
  const unit = Math.min(width, height)
  for (let index = 0; index < 260; index++) {
    ctx.beginPath()
    ctx.arc(random() * width, random() * height, unit * (0.002 + random() * 0.004), 0, TwoPi)
    ctx.fill()
  }
}

const drawSplat = (ctx: CanvasRenderingContext2D, splat: Splat, unit: number, grow: number) => {
  if (grow <= 0.01) {
    return
  }
  if (splat.kind === "dot") {
    const radius = unit * config.dotSize * grow
    ctx.fillStyle = shadeHex(splat.color, 0.3)
    ctx.beginPath()
    ctx.arc(splat.x, splat.y, radius, 0, TwoPi)
    ctx.fill()
    return
  }
  const size = unit * config.bloomSize * (splat.accent ? config.accentScale : 1) * grow
  const random = seeded(splat.beat * 31 + Math.round(splat.x) * 7 + Math.round(splat.y))
  ctx.fillStyle = shadeHex(splat.color, 0.15)
  for (let drop = 0; drop < 7; drop++) {
    const angle = random() * TwoPi
    const distance = size * (1.15 + random() * 0.55)
    ctx.beginPath()
    ctx.arc(
      splat.x + Math.cos(angle) * distance,
      splat.y + Math.sin(angle) * distance,
      size * (0.05 + random() * 0.07),
      0,
      TwoPi
    )
    ctx.fill()
  }
  const petals = petalsFor(splat.beat, size, splat.accent)
  for (const [shade, scale] of [
    [0, 1],
    [0.4, 0.62]
  ] as const) {
    ctx.fillStyle = shade === 0 ? splat.color : shadeHex(splat.color, shade)
    for (const petal of petals) {
      ctx.save()
      ctx.translate(splat.x, splat.y)
      ctx.rotate(petal.angle)
      ctx.beginPath()
      ctx.ellipse((petal.length * scale) / 2, 0, (petal.length * scale) / 2, (petal.width * scale) / 2, 0, 0, TwoPi)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.fillStyle = BeatBloomCenter
  ctx.beginPath()
  ctx.arc(splat.x, splat.y, size * 0.24, 0, TwoPi)
  ctx.fill()
  ctx.fillStyle = shadeHex(splat.color, -0.25)
  for (let seed = 0; seed < 5; seed++) {
    const angle = (seed / 5) * TwoPi + splat.beat
    ctx.beginPath()
    ctx.arc(splat.x + Math.cos(angle) * size * 0.11, splat.y + Math.sin(angle) * size * 0.11, size * 0.035, 0, TwoPi)
    ctx.fill()
  }
}

export class BeatBoard implements PaintToy {
  readonly #width: number
  readonly #height: number
  readonly #unit: number
  readonly #host: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #cache: HTMLCanvasElement
  readonly #cacheCtx: CanvasRenderingContext2D
  readonly #onEvent: (event: BeatBoardEvent) => void
  readonly #listeners = new AbortController()
  readonly #still = reducedMotion()
  #ink: string
  #window = 150
  #clock: BeatClock | null = null
  #lastBeat = -1
  #splats: Array<Splat> = []
  #baked = 0
  #frame: number | null = null

  static make(options: BeatBoardOptions): Effect.Effect<BeatBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const canvas = makeCanvas(options.width, options.height)
      canvas.className = "absolute inset-0 size-full"
      const ctx = yield* context2d(canvas)
      const cache = makeCanvas(options.width, options.height)
      const cacheCtx = yield* context2d(cache)
      return new BeatBoard(options, { canvas, ctx, cache, cacheCtx })
    })
  }

  private constructor(options: BeatBoardOptions, surfaces: BeatSurfaces) {
    this.#width = options.width
    this.#height = options.height
    this.#unit = Math.min(options.width, options.height)
    this.#host = options.host
    this.#ink = options.ink
    this.#onEvent = options.onEvent
    this.#canvas = surfaces.canvas
    this.#ctx = surfaces.ctx
    this.#cache = surfaces.cache
    this.#cacheCtx = surfaces.cacheCtx
    this.#rebuild()
    this.#host.prepend(this.#canvas)
    this.#host.addEventListener("pointerdown", (event) => this.#down(event), { signal: this.#listeners.signal })
    this.#wake()
  }

  clock(): BeatClock | null {
    return this.#clock
  }

  setInk(ink: string): void {
    this.#ink = ink
  }

  setClock(clock: BeatClock | null, window: number): void {
    if (clock !== null && (this.#clock === null || clock.first === 0)) {
      this.#lastBeat = clock.first - 1
    }
    this.#clock = clock
    this.#window = window
    this.#wake()
  }

  configure(): void {
    this.#draw(performance.now())
  }

  undo(): void {
    if (this.#splats.length === 0) {
      return
    }
    this.#splats = this.#splats.slice(0, -1)
    this.#rebuild()
    this.#wake()
    this.#changed()
  }

  clear(): void {
    this.#splats = []
    this.#rebuild()
    this.#wake()
    this.#changed()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = makeCanvas(this.#width, this.#height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        paintPaper(ctx, this.#width, this.#height)
        for (const splat of this.#splats) {
          drawSplat(ctx, splat, this.#unit, 1)
        }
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

  #changed(): void {
    this.#onEvent({ _tag: "Changed", strokes: this.#splats.length })
  }

  #rebuild(): void {
    const ctx = this.#cacheCtx
    paintPaper(ctx, this.#width, this.#height)
    this.#baked = 0
    this.#bake(Number.POSITIVE_INFINITY)
  }

  #bake(now: number): void {
    const ctx = this.#cacheCtx
    while (this.#baked < this.#splats.length) {
      const splat = this.#splats[this.#baked]
      if (splat === undefined || (!this.#still && now - splat.born < config.bloomMs)) {
        return
      }
      drawSplat(ctx, splat, this.#unit, 1)
      this.#baked += 1
    }
  }

  #down(event: PointerEvent): void {
    if (event.button > 0 || this.#clock === null) {
      return
    }
    event.preventDefault()
    const rect = this.#host.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * this.#width
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * this.#height
    const time = event.timeStamp > 0 ? event.timeStamp : performance.now()
    const near = nearestBeat(this.#clock, time)
    const kind = judgeTap(near.offset, this.#window, config.tapLag)
    const beat = Math.max(0, near.index)
    this.#splats.push({
      kind,
      x,
      y,
      color: this.#ink,
      beat,
      accent: kind === "bloom" && beatInBar(beat, config.beatsPerBar) === 0,
      born: performance.now()
    })
    this.#wake()
    this.#onEvent({ _tag: "Tapped", kind, beat })
    this.#changed()
  }

  #wake(): void {
    if (this.#frame === null && !this.#listeners.signal.aborted) {
      this.#frame = requestAnimationFrame((now) => this.#tick(now))
    }
  }

  #tick(now: number): void {
    this.#frame = null
    if (this.#clock !== null) {
      const index = beatIndexAt(this.#clock, now)
      if (index > this.#lastBeat && index >= 0) {
        this.#lastBeat = index
        this.#onEvent({ _tag: "Beat", index })
      }
    }
    this.#bake(now)
    this.#draw(now)
    if (this.#clock !== null || this.#baked < this.#splats.length) {
      this.#wake()
    }
  }

  #draw(now: number): void {
    const ctx = this.#ctx
    ctx.drawImage(this.#cache, 0, 0)
    for (let index = this.#baked; index < this.#splats.length; index++) {
      const splat = this.#splats[index]
      if (splat === undefined) {
        continue
      }
      const age = now - splat.born
      drawSplat(ctx, splat, this.#unit, this.#still ? 1 : growth(age, config.bloomMs))
      if (!this.#still && splat.kind === "bloom") {
        const t = Math.min(1, age / config.bloomMs)
        ctx.strokeStyle = BeatRing
        ctx.globalAlpha = 1 - t
        ctx.lineWidth = this.#unit * 0.012
        ctx.beginPath()
        ctx.arc(splat.x, splat.y, this.#unit * config.bloomSize * (1 + t * 1.2), 0, TwoPi)
        ctx.stroke()
        ctx.globalAlpha = 1
      }
    }
    this.#drawGuide(now)
  }

  #drawGuide(now: number): void {
    const clock = this.#clock
    if (clock === null) {
      return
    }
    const ctx = this.#ctx
    const index = beatIndexAt(clock, now)
    const started = index >= 0
    const glow = started && !this.#still ? pulse(beatPhase(clock, now)) : 0
    if (glow > 0) {
      ctx.strokeStyle = BeatGuide.glow
      ctx.globalAlpha = glow
      ctx.lineWidth = this.#unit * 0.03
      ctx.strokeRect(0, 0, this.#width, this.#height)
      ctx.globalAlpha = 1
    }
    const bar = config.beatsPerBar
    const current = started ? beatInBar(index, bar) : -1
    const radius = this.#unit * 0.032
    const gap = radius * 3.1
    const left = this.#width / 2 - (gap * (bar - 1)) / 2
    const top = radius * 2.1
    for (let slot = 0; slot < bar; slot++) {
      const lit = slot === current
      const scale = lit ? 1 + 0.35 * glow : 1
      ctx.fillStyle = lit ? (slot === 0 ? BeatGuide.accent : BeatGuide.lit) : BeatGuide.idle
      ctx.strokeStyle = BeatGuide.edge
      ctx.lineWidth = Math.max(2, this.#unit * 0.006)
      ctx.beginPath()
      ctx.arc(left + slot * gap, top, radius * scale * (slot === 0 ? 1.15 : 1), 0, TwoPi)
      ctx.fill()
      ctx.stroke()
    }
  }
}
