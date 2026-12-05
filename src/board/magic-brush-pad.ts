import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import {
  FireworkGold,
  GlitterGlint,
  GlitterShine,
  MagicPapers,
  NeonCore,
  RainbowStroke
} from "../constants/magic-brushes.ts"
import {
  canvasResolution,
  closingCurve,
  curvesThrough,
  fireworkBurst,
  fitAspect,
  glitterSpecks,
  grainMask,
  hueAlong,
  isLiveBrush,
  middleCurve,
  openingCurve,
  previewPath,
  ribbonStamp,
  sparkAt,
  sparkTrail,
  spacingFor,
  sprayDots,
  startWalk,
  straightCurve,
  walkCurve
} from "../engine/magic-brushes.ts"
import type { BrushId, Curve, PaperId, Sample, Spark, Speck, Stamp, Walk } from "../engine/magic-brushes.ts"
import { historyLimit } from "../engine/history.ts"
import { seededRandom } from "../engine/random.ts"
import type { Point } from "../engine/geometry.ts"
import { distance, clamp } from "../engine/geometry.ts"
import { reducedMotion } from "../platform/motion.ts"
import { hexToRgb, shadeHex } from "../engine/color.ts"
import { Black } from "../constants/basic-colors.ts"

export interface MagicSettings {
  readonly brush: BrushId
  readonly ink: string
  readonly size: number
  readonly paper: PaperId
}

export interface MagicPadState {
  readonly undoable: number
  readonly strokes: number
}

export interface MagicPadOptions {
  readonly host: HTMLElement
  readonly settings: MagicSettings
  readonly onChange: (state: MagicPadState) => void
}

type Ctx = CanvasRenderingContext2D

const config = AppConfig.magicBrushes

interface MagicSurfaces {
  readonly paper: HTMLCanvasElement
  readonly ink: HTMLCanvasElement
  readonly live: HTMLCanvasElement
  readonly fx: HTMLCanvasElement
  readonly paperCtx: Ctx
  readonly inkCtx: Ctx
  readonly liveCtx: Ctx
  readonly fxCtx: Ctx
}

const makeCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

const layer = (width: number, height: number): HTMLCanvasElement => {
  const canvas = makeCanvas(width, height)
  canvas.className = "absolute inset-0 size-full pointer-events-none"
  return canvas
}

const copyOf = (source: HTMLCanvasElement): HTMLCanvasElement | null => {
  const copy = makeCanvas(source.width, source.height)
  const ctx = copy.getContext("2d")
  if (!ctx) {
    return null
  }
  ctx.drawImage(source, 0, 0)
  return copy
}

const now = (): number => globalThis.performance?.now() ?? Date.now()

const paintPaper = (ctx: Ctx, width: number, height: number, paper: PaperId, scale: number): void => {
  const look = MagicPapers[paper]
  ctx.save()
  ctx.globalCompositeOperation = "source-over"
  ctx.globalAlpha = 1
  ctx.fillStyle = look.base
  ctx.fillRect(0, 0, width, height)
  if (look.dots !== undefined) {
    const gap = config.dotSpacing * scale
    ctx.fillStyle = look.dots
    for (let y = gap / 2; y < height; y += gap) {
      for (let x = gap / 2; x < width; x += gap) {
        ctx.beginPath()
        ctx.arc(x, y, 1.7 * scale, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  if (look.fibers !== undefined) {
    const random = seededRandom(7331)
    ctx.strokeStyle = look.fibers
    ctx.lineCap = "round"
    const fibers = Math.round((width * height) / (900 * scale * scale))
    for (let index = 0; index < fibers; index++) {
      const x = random() * width
      const y = random() * height
      const angle = random() * Math.PI
      const length = (4 + random() * 10) * scale
      ctx.lineWidth = (0.6 + random() * 0.8) * scale
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
      ctx.stroke()
    }
  }
  ctx.restore()
}

const grainCache = new Map<string, HTMLCanvasElement>()

const grainTile = (kind: "crayon" | "chalk", ink: string): HTMLCanvasElement | null => {
  const key = `${kind}:${ink}`
  const cached = grainCache.get(key)
  if (cached) {
    return cached
  }
  const size = config.grainTile
  const tile = makeCanvas(size, size)
  const ctx = tile.getContext("2d")
  if (!ctx) {
    return null
  }
  const image = ctx.createImageData(size, size)
  const mask =
    kind === "crayon"
      ? grainMask(seededRandom(41), size, size, config.crayonCoverage, 0.18)
      : grainMask(seededRandom(97), size, size, config.chalkCoverage, 0.55)
  const color = kind === "chalk" ? shadeHex(ink, 0.12) : ink
  const { r, g, b } = hexToRgb(color)
  mask.forEach((on, index) => {
    image.data[index * 4] = r
    image.data[index * 4 + 1] = g
    image.data[index * 4 + 2] = b
    image.data[index * 4 + 3] = on === 1 ? 255 : 0
  })
  ctx.putImageData(image, 0, 0)
  grainCache.set(key, tile)
  return tile
}

const grainPattern = (ctx: Ctx, kind: "crayon" | "chalk", ink: string, scale: number): CanvasPattern | string => {
  const tile = grainTile(kind, ink)
  const pattern = tile ? ctx.createPattern(tile, "repeat") : null
  if (!pattern) {
    return ink
  }
  const cell = config.grainCell * scale
  pattern.setTransform?.(new DOMMatrix([cell, 0, 0, cell, 0, 0]))
  return pattern
}

const traceCurve = (ctx: Ctx, curve: Curve): void => {
  ctx.beginPath()
  ctx.moveTo(curve.from.x, curve.from.y)
  if (curve.from.x === curve.to.x && curve.from.y === curve.to.y) {
    ctx.lineTo(curve.to.x + 0.01, curve.to.y)
  } else {
    ctx.quadraticCurveTo(curve.control.x, curve.control.y, curve.to.x, curve.to.y)
  }
}

const tracePath = (ctx: Ctx, points: ReadonlyArray<Point>): void => {
  ctx.beginPath()
  curvesThrough(points).forEach((curve, index) => {
    if (index === 0) {
      ctx.moveTo(curve.from.x, curve.from.y)
    }
    if (curve.from.x === curve.to.x && curve.from.y === curve.to.y) {
      ctx.lineTo(curve.to.x + 0.01, curve.to.y)
    } else {
      ctx.quadraticCurveTo(curve.control.x, curve.control.y, curve.to.x, curve.to.y)
    }
  })
}

const starShape = (ctx: Ctx, x: number, y: number, outer: number, points: number, inner: number, turn: number) => {
  ctx.beginPath()
  for (let index = 0; index < points * 2; index++) {
    const radius = index % 2 === 0 ? outer : outer * inner
    const angle = turn + (Math.PI / points) * index - Math.PI / 2
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
  }
  ctx.closePath()
}

const heartShape = (ctx: Ctx, x: number, y: number, size: number, turn: number) => {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.scale(size / 16, size / 16)
  ctx.beginPath()
  ctx.moveTo(0, 13)
  ctx.bezierCurveTo(-18, 2, -12, -14, 0, -6)
  ctx.bezierCurveTo(12, -14, 18, 2, 0, 13)
  ctx.closePath()
  ctx.restore()
}

interface Burst {
  readonly _tag: "Burst"
  readonly center: Point
  readonly sparks: ReadonlyArray<Spark>
  readonly colors: ReadonlyArray<string>
  readonly dot: number
  readonly born: number
}

interface Bloom {
  readonly _tag: "Bloom"
  readonly image: HTMLCanvasElement
  readonly color: string
  readonly blur: number
  readonly born: number
}

interface Glint {
  readonly _tag: "Glint"
  readonly x: number
  readonly y: number
  readonly size: number
  readonly born: number
}

export type Flourish = Burst | Bloom | Glint

export interface PainterLayers {
  readonly ink: Ctx
  readonly live: Ctx
  readonly scale: number
}

const drawBurst = (ctx: Ctx, burst: Burst, progress: number): void => {
  const beads = 4
  ctx.save()
  ctx.globalCompositeOperation = "source-over"
  ctx.lineCap = "round"
  burst.sparks.forEach((spark, index) => {
    const color = burst.colors[index % burst.colors.length] ?? FireworkGold
    const tip = sparkAt(burst.center, spark, progress)
    const tail = sparkAt(burst.center, spark, progress * 0.18)
    const gradient = ctx.createLinearGradient(tail.x, tail.y, tip.x, tip.y)
    gradient.addColorStop(0, "rgba(255, 255, 255, 0)")
    gradient.addColorStop(1, color)
    ctx.globalAlpha = 1
    ctx.strokeStyle = gradient
    ctx.lineWidth = burst.dot * spark.dot * 0.9
    ctx.beginPath()
    ctx.moveTo(tail.x, tail.y)
    ctx.lineTo(tip.x, tip.y)
    ctx.stroke()
    ctx.fillStyle = color
    sparkTrail(burst.center, spark, progress * 1.12, beads + 2)
      .slice(beads)
      .forEach((point) => {
        ctx.globalAlpha = 0.7
        ctx.beginPath()
        ctx.arc(point.x, point.y, burst.dot * spark.dot * 0.35, 0, Math.PI * 2)
        ctx.fill()
      })
    ctx.globalAlpha = 1
    ctx.fillStyle = index % 3 === 0 ? FireworkGold : color
    starShape(ctx, tip.x, tip.y, burst.dot * 1.7 * spark.dot, 4, 0.38, spark.angle)
    ctx.fill()
  })
  ctx.globalAlpha = Math.max(0, 1 - progress * 1.4)
  ctx.fillStyle = FireworkGold
  ctx.beginPath()
  ctx.arc(burst.center.x, burst.center.y, burst.dot * 3.2 * (1 - progress * 0.5), 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const drawGlint = (ctx: Ctx, glint: Glint, progress: number): void => {
  const pulse = Math.sin(Math.PI * clamp(progress, 0, 1))
  if (pulse <= 0) {
    return
  }
  ctx.save()
  ctx.globalAlpha = pulse
  ctx.fillStyle = GlitterGlint
  starShape(ctx, glint.x, glint.y, glint.size * (0.5 + pulse * 0.7), 4, 0.22, progress * 0.8)
  ctx.fill()
  ctx.restore()
}

const drawBloom = (ctx: Ctx, bloom: Bloom, progress: number): void => {
  ctx.save()
  ctx.globalAlpha = 0.32 * (1 - progress)
  ctx.shadowColor = bloom.color
  ctx.shadowBlur = bloom.blur * (0.3 + progress * 1.4)
  ctx.drawImage(bloom.image, 0, 0)
  ctx.restore()
}

const flourishLength = (flourish: Flourish): number =>
  flourish._tag === "Burst" ? config.fireworkMs : flourish._tag === "Bloom" ? config.bloomMs : config.glintMs

const drawFlourish = (ctx: Ctx, flourish: Flourish, at: number): void => {
  const progress = Math.min(1, (at - flourish.born) / flourishLength(flourish))
  if (flourish._tag === "Burst") {
    drawBurst(ctx, flourish, progress)
  } else if (flourish._tag === "Bloom") {
    drawBloom(ctx, flourish, progress)
  } else {
    drawGlint(ctx, flourish, progress)
  }
}

const settleFlourish = (ink: Ctx, flourish: Flourish): void => {
  if (flourish._tag === "Burst") {
    drawBurst(ink, flourish, 1)
  }
}

export class StrokePainter {
  readonly flourishes: Array<Flourish> = []
  readonly specks: Array<Point> = []
  readonly #layers: PainterLayers
  readonly #settings: MagicSettings
  readonly #random: () => number
  readonly #width: number
  readonly #spacing: number
  readonly #points: Array<Point> = []
  #walk: Walk = startWalk()
  #hueStart: number
  #stamps = 0
  #heldFor = 0

  constructor(layers: PainterLayers, settings: MagicSettings, seed: number, hueStart: number) {
    this.#layers = layers
    this.#settings = settings
    this.#random = seededRandom(seed)
    this.#hueStart = hueStart
    this.#width = Math.max(1, settings.size * config.sizeScale * layers.scale)
    this.#spacing = spacingFor(settings.brush, this.#width)
  }

  get hueEnd(): number {
    return hueAlong(this.#walk.travelled, config.rainbowPeriod * this.#layers.scale, this.#hueStart)
  }

  get live(): boolean {
    return isLiveBrush(this.#settings.brush)
  }

  get liveAlpha(): number {
    const brush = this.#settings.brush
    return brush === "marker" ? config.markerAlpha : brush === "watercolor" ? config.watercolorAlpha : 1
  }

  start(point: Point, at: number): void {
    this.#points.push(point)
    if (this.live) {
      this.#renderLive()
      return
    }
    if (this.#settings.brush === "fireworks") {
      this.#burst(point, config.fireworkRadius, at)
      this.#walk = { travelled: 0, next: this.#spacing }
      return
    }
    this.#paintCurve(straightCurve(point, point), at)
  }

  extend(point: Point, at: number): void {
    const last = this.#points.at(-1)
    if (last !== undefined && distance(last, point) < 0.5 * this.#layers.scale) {
      return
    }
    this.#points.push(point)
    this.#heldFor = 0
    if (this.live) {
      return
    }
    const count = this.#points.length
    const [before, corner] = [this.#points[count - 3], this.#points[count - 2]]
    if (count === 2 && corner !== undefined) {
      this.#paintCurve(openingCurve(corner, point), at)
    } else if (before !== undefined && corner !== undefined) {
      this.#paintCurve(middleCurve(before, corner, point), at)
    }
  }

  hold(elapsed: number): void {
    if (this.#settings.brush !== "spray") {
      return
    }
    const last = this.#points.at(-1)
    if (last === undefined) {
      return
    }
    this.#heldFor += elapsed
    const dots = Math.floor(this.#heldFor * config.sprayPerMs)
    if (dots > 0) {
      this.#heldFor -= dots / config.sprayPerMs
      this.#spray(last, dots)
    }
  }

  renderLive(): void {
    if (this.live) {
      this.#renderLive()
    }
  }

  end(at: number): void {
    const count = this.#points.length
    const before = this.#points[count - 2]
    const last = this.#points[count - 1]
    if (this.live) {
      this.#renderLive()
      this.#commitLive(at)
      return
    }
    if (before !== undefined && last !== undefined) {
      this.#paintCurve(closingCurve(before, last), at)
    }
  }

  #renderLive(): void {
    const { live, scale } = this.#layers
    const canvas = live.canvas
    const brush = this.#settings.brush
    const ink = this.#settings.ink
    const width = this.#width
    live.save()
    live.clearRect(0, 0, canvas.width, canvas.height)
    live.lineCap = "round"
    live.lineJoin = "round"
    tracePath(live, this.#points)
    if (brush === "marker") {
      live.strokeStyle = ink
      live.lineWidth = width
      live.stroke()
    } else if (brush === "watercolor") {
      live.strokeStyle = ink
      live.shadowColor = ink
      live.shadowBlur = width * 0.35
      const passes: ReadonlyArray<readonly [number, number, number]> = [
        [1.05, 0.06, -0.05],
        [0.85, -0.07, 0.06],
        [0.6, 0.02, 0.02]
      ]
      for (const [share, dx, dy] of passes) {
        live.save()
        live.translate(width * dx, width * dy)
        live.globalAlpha = 0.5
        live.lineWidth = width * share
        live.stroke()
        live.restore()
      }
    } else {
      live.strokeStyle = ink
      live.shadowColor = ink
      live.lineWidth = width * 0.6
      live.shadowBlur = width * 1.5 + 6 * scale
      live.stroke()
      live.shadowBlur = width * 0.55
      live.stroke()
      live.shadowBlur = width * 0.2
      live.shadowColor = NeonCore
      live.strokeStyle = shadeHex(ink, 0.78)
      live.lineWidth = width * 0.24
      live.stroke()
    }
    live.restore()
  }

  #commitLive(at: number): void {
    const { ink, live } = this.#layers
    const brush = this.#settings.brush
    ink.save()
    ink.globalCompositeOperation = "source-over"
    if (brush === "watercolor") {
      ink.globalAlpha = 0.24
      ink.shadowColor = this.#settings.ink
      ink.shadowBlur = this.#width * 0.9
      ink.drawImage(live.canvas, 0, 0)
      ink.shadowBlur = 0
      ink.globalAlpha = config.watercolorAlpha
      ink.drawImage(live.canvas, 0, 0)
      const image = copyOf(live.canvas)
      if (image) {
        this.flourishes.push({ _tag: "Bloom", image, color: this.#settings.ink, blur: this.#width, born: at })
      }
    } else {
      ink.globalAlpha = brush === "marker" ? config.markerAlpha : 1
      ink.drawImage(live.canvas, 0, 0)
    }
    ink.restore()
    live.clearRect(0, 0, live.canvas.width, live.canvas.height)
  }

  #paintCurve(curve: Curve, at: number): void {
    const { ink, scale } = this.#layers
    const brush = this.#settings.brush
    const width = this.#width
    const walked = walkCurve(this.#walk, curve, this.#spacing)
    this.#walk = walked.walk
    ink.save()
    ink.lineCap = "round"
    ink.lineJoin = "round"
    if (brush === "crayon" || brush === "chalk") {
      ink.strokeStyle = grainPattern(ink, brush, this.#settings.ink, scale)
      ink.fillStyle = ink.strokeStyle
      ink.lineWidth = width * (brush === "chalk" ? 0.92 : 1)
      traceCurve(ink, curve)
      ink.stroke()
      for (const sample of walked.samples) {
        this.#roughEdge(sample, brush === "chalk")
      }
    } else if (brush === "eraser") {
      ink.globalCompositeOperation = "destination-out"
      ink.strokeStyle = Black
      ink.lineWidth = width * 1.4
      traceCurve(ink, curve)
      ink.stroke()
    } else if (brush === "rainbow") {
      let from = curve.from
      for (const sample of walked.samples) {
        const hue = hueAlong(sample.distance, config.rainbowPeriod * scale, this.#hueStart)
        ink.strokeStyle = `hsl(${hue} ${RainbowStroke.saturation}% ${RainbowStroke.lightness}%)`
        ink.lineWidth = width
        ink.beginPath()
        ink.moveTo(from.x, from.y)
        ink.lineTo(sample.x + (sample.x === from.x && sample.y === from.y ? 0.01 : 0), sample.y)
        ink.stroke()
        from = sample
      }
    } else if (brush === "glitter") {
      for (const sample of walked.samples) {
        this.#glitter(sample, at)
      }
    } else if (brush === "spray") {
      for (const sample of walked.samples) {
        this.#spray(sample, config.sprayCount)
      }
    } else if (brush === "ribbon") {
      ink.strokeStyle = shadeHex(this.#settings.ink, 0.55)
      ink.lineWidth = Math.max(1.5 * scale, width * 0.14)
      traceCurve(ink, curve)
      ink.stroke()
      for (const sample of walked.samples) {
        this.#stamp(ribbonStamp(this.#stamps++, sample, width * 1.25))
      }
    } else if (brush === "fireworks") {
      for (const sample of walked.samples) {
        this.#burst(sample, config.fireworkTrailRadius, at)
      }
    }
    ink.restore()
  }

  #roughEdge(sample: Sample, chalk: boolean): void {
    const ink = this.#layers.ink
    const radius = this.#width / 2
    const count = chalk ? 5 : 3
    for (let index = 0; index < count; index++) {
      const angle = this.#random() * Math.PI * 2
      const reach = radius * (chalk ? 0.85 + this.#random() * 0.45 : 0.8 + this.#random() * 0.25)
      const size = radius * (chalk ? 0.06 + this.#random() * 0.1 : 0.12 + this.#random() * 0.12)
      ink.globalAlpha = chalk ? 0.35 + this.#random() * 0.4 : 1
      ink.beginPath()
      ink.arc(sample.x + Math.cos(angle) * reach, sample.y + Math.sin(angle) * reach, size, 0, Math.PI * 2)
      ink.fill()
    }
    ink.globalAlpha = 1
  }

  #glitter(sample: Sample, at: number): void {
    const ink = this.#layers.ink
    const radius = this.#width * 0.6
    const specks = glitterSpecks(this.#random, sample, radius, config.glitterCount)
    specks.forEach((speck) => this.#speck(speck))
    const shine = specks[0]
    if (shine !== undefined) {
      this.specks.push(shine)
      if (this.#random() < config.glintChance) {
        this.flourishes.push({ _tag: "Glint", x: shine.x, y: shine.y, size: radius * 0.9, born: at })
      }
    }
    ink.globalAlpha = 1
  }

  #speck(speck: Speck): void {
    const ink = this.#layers.ink
    ink.fillStyle =
      speck.shape === "star" && speck.tone > 0.4
        ? GlitterShine
        : speck.tone >= 0
          ? shadeHex(this.#settings.ink, speck.tone * 0.65)
          : shadeHex(this.#settings.ink, speck.tone * 0.35)
    if (speck.shape === "dot") {
      ink.beginPath()
      ink.arc(speck.x, speck.y, speck.size, 0, Math.PI * 2)
      ink.fill()
    } else if (speck.shape === "diamond") {
      starShape(ink, speck.x, speck.y, speck.size * 1.4, 2, 0.6, speck.rotation)
      ink.fill()
    } else {
      starShape(ink, speck.x, speck.y, speck.size, 4, 0.3, speck.rotation)
      ink.fill()
    }
  }

  #spray(center: Point, count: number): void {
    const ink = this.#layers.ink
    ink.save()
    ink.fillStyle = this.#settings.ink
    for (const dot of sprayDots(this.#random, center, this.#width * 1.15, count, Math.max(0.8, this.#width * 0.05))) {
      ink.globalAlpha = dot.alpha
      ink.beginPath()
      ink.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2)
      ink.fill()
    }
    ink.restore()
  }

  #stamp(stamp: Stamp): void {
    const { ink, scale } = this.#layers
    const color = shadeHex(this.#settings.ink, stamp.tint)
    ink.save()
    ink.fillStyle = color
    ink.strokeStyle = shadeHex(this.#settings.ink, -0.35)
    ink.lineWidth = Math.max(1.2 * scale, stamp.size * 0.1)
    if (stamp.shape === "star") {
      starShape(ink, stamp.x, stamp.y, stamp.size, 5, 0.48, stamp.rotation)
    } else if (stamp.shape === "heart") {
      heartShape(ink, stamp.x, stamp.y, stamp.size * 1.05, stamp.rotation)
    } else {
      ink.beginPath()
      ink.arc(stamp.x, stamp.y, stamp.size * 0.72, 0, Math.PI * 2)
    }
    ink.fill()
    ink.stroke()
    ink.fillStyle = "rgba(255, 255, 255, 0.7)"
    ink.beginPath()
    ink.arc(stamp.x - stamp.size * 0.25, stamp.y - stamp.size * 0.25, stamp.size * 0.16, 0, Math.PI * 2)
    ink.fill()
    ink.restore()
  }

  #burst(center: Point, radius: number, at: number): void {
    const width = this.#width
    const big = radius === config.fireworkRadius
    const rays = big ? config.fireworkRays : Math.round(config.fireworkRays * 0.6)
    const ink = this.#settings.ink
    this.flourishes.push({
      _tag: "Burst",
      center,
      sparks: fireworkBurst(this.#random, rays, width * radius),
      colors: [ink, shadeHex(ink, 0.45), FireworkGold],
      dot: Math.max(1.2 * this.#layers.scale, width * (big ? 0.16 : 0.12)),
      born: at
    })
  }
}

export const drawBrushPreview = (canvas: HTMLCanvasElement, brush: BrushId, ink: string, paper: PaperId): void => {
  const pixelRatio = Math.min(3, globalThis.devicePixelRatio || 1)
  const cssWidth = canvas.clientWidth || 64
  const cssHeight = canvas.clientHeight || 40
  canvas.width = Math.round(cssWidth * pixelRatio)
  canvas.height = Math.round(cssHeight * pixelRatio)
  const target = canvas.getContext("2d")
  const sheet = makeCanvas(canvas.width, canvas.height)
  const ctx = sheet.getContext("2d")
  const live = makeCanvas(canvas.width, canvas.height).getContext("2d")
  if (!target || !ctx || !live) {
    return
  }
  paintPaper(target, canvas.width, canvas.height, paper, pixelRatio * 0.6)
  const layers = { ink: ctx, live, scale: pixelRatio }
  const size = config.previewWidth / config.sizeScale
  const path = previewPath(canvas.width, canvas.height, config.previewSteps)
  if (brush === "eraser") {
    return
  }
  const painter = new StrokePainter(
    layers,
    { brush, ink, size: brush === "fireworks" ? size * 0.9 : size, paper },
    11,
    0
  )
  const points =
    brush === "fireworks"
      ? [
          { x: canvas.width * 0.3, y: canvas.height * 0.45 },
          { x: canvas.width * 0.72, y: canvas.height * 0.55 }
        ]
      : path
  points.forEach((point, index) => {
    if (brush === "fireworks") {
      painter.start(point, 0)
    } else if (index === 0) {
      painter.start(point, 0)
    } else {
      painter.extend(point, 0)
    }
  })
  painter.end(0)
  painter.flourishes.forEach((flourish) => settleFlourish(ctx, flourish))
  target.drawImage(sheet, 0, 0)
}

export class MagicBrushPad {
  readonly #host: HTMLElement
  readonly #onChange: (state: MagicPadState) => void
  readonly #listeners = new AbortController()
  readonly #paper: HTMLCanvasElement
  readonly #ink: HTMLCanvasElement
  readonly #live: HTMLCanvasElement
  readonly #fx: HTMLCanvasElement
  readonly #paperCtx: Ctx
  readonly #inkCtx: Ctx
  readonly #liveCtx: Ctx
  readonly #fxCtx: Ctx
  readonly #history: Array<HTMLCanvasElement> = []
  readonly #width: number
  readonly #height: number
  readonly #scale: number
  #settings: MagicSettings
  #painter: StrokePainter | null = null
  #pointer: number | null = null
  #rect: DOMRect | null = null
  #pending: Array<Point> = []
  #flourishes: Array<Flourish> = []
  #specks: Array<Point> = []
  #twinkleUntil = 0
  #lastTwinkle = 0
  #frame: number | null = null
  #lastFrame = 0
  #seed = 1
  #hue = 0
  #strokes = 0

  static make(options: MagicPadOptions): Effect.Effect<MagicBrushPad, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const host = options.host
      const stage = host.parentElement
      const aspect = fitAspect(stage?.clientWidth || 1, stage?.clientHeight || 1, config.minAspect, config.maxAspect)
      host.style.aspectRatio = String(aspect)
      host.style.width = `min(100cqw, calc(100cqh * ${aspect}))`
      const resolution = canvasResolution(
        host.clientWidth,
        host.clientHeight,
        globalThis.devicePixelRatio || 1,
        config.maxSide
      )
      const paper = layer(resolution.width, resolution.height)
      const ink = layer(resolution.width, resolution.height)
      const live = layer(resolution.width, resolution.height)
      const fx = layer(resolution.width, resolution.height)
      const inkCtx = yield* context2d(ink)
      const liveCtx = yield* context2d(live)
      const fxCtx = yield* context2d(fx)
      const paperCtx = yield* context2d(paper)
      return new MagicBrushPad(options, resolution, { paper, ink, live, fx, paperCtx, inkCtx, liveCtx, fxCtx })
    })
  }

  private constructor(
    options: MagicPadOptions,
    resolution: { readonly width: number; readonly height: number; readonly scale: number },
    surfaces: MagicSurfaces
  ) {
    this.#host = options.host
    this.#onChange = options.onChange
    this.#settings = options.settings
    this.#width = resolution.width
    this.#height = resolution.height
    this.#scale = resolution.scale
    this.#paper = surfaces.paper
    this.#ink = surfaces.ink
    this.#live = surfaces.live
    this.#fx = surfaces.fx
    this.#paperCtx = surfaces.paperCtx
    this.#inkCtx = surfaces.inkCtx
    this.#liveCtx = surfaces.liveCtx
    this.#fxCtx = surfaces.fxCtx
    this.#host.prepend(this.#paper, this.#ink, this.#live, this.#fx)
    paintPaper(this.#paperCtx, this.#width, this.#height, this.#settings.paper, this.#scale)
    const signal = this.#listeners.signal
    const host = this.#host
    host.addEventListener("pointerdown", (event) => this.#down(event), { signal })
    host.addEventListener("pointermove", (event) => this.#move(event), { signal })
    host.addEventListener("pointerup", (event) => this.#up(event), { signal })
    host.addEventListener("pointercancel", (event) => this.#up(event), { signal })
    host.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false, signal })
  }

  configure(settings: MagicSettings): void {
    const paperChanged = settings.paper !== this.#settings.paper
    this.#settings = settings
    if (paperChanged) {
      paintPaper(this.#paperCtx, this.#width, this.#height, settings.paper, this.#scale)
    }
  }

  undo(): void {
    this.#settle()
    const previous = this.#history.pop()
    if (previous === undefined) {
      return
    }
    this.#inkCtx.save()
    this.#inkCtx.globalCompositeOperation = "copy"
    this.#inkCtx.drawImage(previous, 0, 0)
    this.#inkCtx.restore()
    this.#strokes = Math.max(0, this.#strokes - 1)
    this.#report()
  }

  clear(): void {
    this.#settle()
    this.#history.length = 0
    this.#specks = []
    this.#inkCtx.clearRect(0, 0, this.#width, this.#height)
    this.#strokes = 0
    this.#report()
  }

  compose(square: boolean): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const width = square ? Math.max(this.#width, this.#height) : this.#width
    const height = square ? width : this.#height
    const canvas = makeCanvas(width, height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        this.#settle()
        paintPaper(ctx, width, height, this.#settings.paper, this.#scale)
        ctx.drawImage(this.#ink, Math.round((width - this.#width) / 2), Math.round((height - this.#height) / 2))
        return canvas
      })
    )
  }

  destroy(): void {
    this.#listeners.abort()
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame)
    }
    for (const canvas of [this.#paper, this.#ink, this.#live, this.#fx]) {
      canvas.remove()
    }
    this.#host.style.aspectRatio = ""
    this.#host.style.width = ""
  }

  #report(): void {
    this.#onChange({ undoable: this.#history.length, strokes: this.#strokes })
  }

  #snapshot(): void {
    const copy = copyOf(this.#ink)
    if (!copy) {
      return
    }
    this.#history.push(copy)
    while (this.#history.length > historyLimit(config.undoLimit, copy.width * copy.height * 4)) {
      this.#history.shift()
    }
  }

  #settle(): void {
    if (this.#painter !== null) {
      this.#flush()
      this.#painter.end(now())
      this.#adopt(this.#painter)
      this.#painter = null
      this.#pointer = null
      this.#strokes++
    }
    for (const flourish of this.#flourishes) {
      settleFlourish(this.#inkCtx, flourish)
    }
    this.#flourishes = []
    this.#fxCtx.clearRect(0, 0, this.#width, this.#height)
  }

  #adopt(painter: StrokePainter): void {
    const motion = !reducedMotion()
    for (const flourish of painter.flourishes) {
      if (motion) {
        this.#flourishes.push(flourish)
      } else {
        settleFlourish(this.#inkCtx, flourish)
      }
    }
    painter.flourishes.length = 0
    if (painter.specks.length > 0) {
      this.#specks.push(...painter.specks)
      painter.specks.length = 0
      if (this.#specks.length > config.twinkleSpots) {
        this.#specks.splice(0, this.#specks.length - config.twinkleSpots)
      }
    }
  }

  #toCanvas(event: PointerEvent): Point {
    const rect = this.#rect ?? this.#paper.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.#width,
      y: ((event.clientY - rect.top) / rect.height) * this.#height
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0) {
      return
    }
    event.preventDefault()
    this.#settle()
    this.#host.setPointerCapture?.(event.pointerId)
    this.#pointer = event.pointerId
    this.#rect = this.#paper.getBoundingClientRect()
    this.#snapshot()
    const painter = new StrokePainter(
      { ink: this.#inkCtx, live: this.#liveCtx, scale: this.#scale },
      this.#settings,
      this.#seed++,
      this.#hue
    )
    this.#live.style.opacity = String(painter.liveAlpha)
    this.#painter = painter
    this.#pending = []
    painter.start(this.#toCanvas(event), now())
    this.#adopt(painter)
    this.#request()
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    event.preventDefault()
    const coalesced = event.getCoalescedEvents?.() ?? []
    for (const sample of coalesced.length > 0 ? coalesced : [event]) {
      this.#pending.push(this.#toCanvas(sample))
    }
    this.#request()
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer || this.#painter === null) {
      return
    }
    const painter = this.#painter
    this.#flush()
    painter.end(now())
    this.#adopt(painter)
    this.#hue = painter.hueEnd
    if (this.#settings.brush === "glitter") {
      this.#twinkleUntil = now() + config.twinkleMs
    }
    this.#painter = null
    this.#pointer = null
    this.#rect = null
    this.#strokes++
    this.#report()
    this.#request()
  }

  #flush(): void {
    const painter = this.#painter
    if (painter === null || this.#pending.length === 0) {
      return
    }
    const at = now()
    for (const point of this.#pending) {
      painter.extend(point, at)
    }
    this.#pending = []
    painter.renderLive()
    this.#adopt(painter)
  }

  #request(): void {
    if (this.#frame === null) {
      this.#frame = requestAnimationFrame((time) => this.#tick(time))
    }
  }

  #tick(time: number): void {
    this.#frame = null
    const elapsed = this.#lastFrame === 0 ? 16 : Math.min(64, time - this.#lastFrame)
    this.#lastFrame = time
    const painter = this.#painter
    if (painter !== null) {
      if (this.#pending.length > 0) {
        this.#flush()
      } else {
        painter.hold(elapsed)
      }
    }
    const at = now()
    this.#twinkle(at)
    this.#animate(at)
    if (this.#painter !== null || this.#flourishes.length > 0 || at < this.#twinkleUntil) {
      this.#request()
    } else {
      this.#lastFrame = 0
    }
  }

  #twinkle(at: number): void {
    if (at >= this.#twinkleUntil || this.#specks.length === 0 || reducedMotion()) {
      return
    }
    if (at - this.#lastTwinkle < config.twinkleEveryMs) {
      return
    }
    this.#lastTwinkle = at
    const spot = this.#specks[Math.floor(Math.random() * this.#specks.length)]
    if (spot !== undefined) {
      const size = this.#settings.size * config.sizeScale * this.#scale * 0.5
      this.#flourishes.push({ _tag: "Glint", x: spot.x, y: spot.y, size, born: at })
    }
  }

  #animate(at: number): void {
    const fx = this.#fxCtx
    if (this.#flourishes.length === 0) {
      return
    }
    fx.clearRect(0, 0, this.#width, this.#height)
    const remaining: Array<Flourish> = []
    for (const flourish of this.#flourishes) {
      if (at - flourish.born >= flourishLength(flourish)) {
        settleFlourish(this.#inkCtx, flourish)
      } else {
        drawFlourish(fx, flourish, at)
        remaining.push(flourish)
      }
    }
    this.#flourishes = remaining
  }
}
