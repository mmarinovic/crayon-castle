import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import { context2d } from "./canvas-context.ts"
import {
  BeeColors,
  ButterflyWings,
  FlowerCenters,
  GardenCloud,
  GardenGrass,
  GardenHills,
  GardenInk,
  GardenLeaf,
  GardenRain,
  GardenSky,
  GardenSoil,
  GardenStem,
  GardenSun,
  GardenSunshine,
  LadybugColors
} from "../constants/garden-brush.ts"
import {
  boostFor,
  easeOutBack,
  flutter,
  grassPlan,
  growAround,
  mergePlans,
  partialPath,
  petalLayout,
  resample,
  spreadAlong,
  seedPlan,
  stage,
  stampPlan,
  surpriseFor,
  vinePlan
} from "../engine/garden-brush.ts"
import type { Bloom, GardenTool, Leaf, PlantPlan, Point, Shoot, Surprise } from "../engine/garden-brush.ts"
import type { GardenSettings, PaintToy, ToyOptions, ToySettings } from "../services/paint-toys.ts"
import { seededRandom } from "../engine/random.ts"
import { reducedMotion } from "../platform/motion.ts"
import { shadeHex } from "../engine/color.ts"
import { clamp } from "../engine/geometry.ts"

const config = AppConfig.gardenBrush
const TwoPi = Math.PI * 2

type Item =
  | {
      readonly _tag: "Plant"
      readonly tool: GardenTool
      readonly plan: PlantPlan
      readonly color: string
      readonly born: number
      readonly surprise: Surprise | null
      boost: number
      open: number
      boostTarget: number
      openTarget: number
    }
  | { readonly _tag: "Rain" | "Sun"; readonly stroke: ReadonlyArray<Point>; readonly born: number }

type Plant = Extract<Item, { readonly _tag: "Plant" }>

interface GardenSurfaces {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly background: HTMLCanvasElement
  readonly cache: HTMLCanvasElement
  readonly cacheCtx: CanvasRenderingContext2D
}

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

const polyline = (ctx: CanvasRenderingContext2D, points: ReadonlyArray<Point>) => {
  ctx.beginPath()
  points.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)))
}

const cloud = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  ctx.beginPath()
  ctx.arc(x, y, size, 0, TwoPi)
  ctx.arc(x + size * 0.9, y - size * 0.35, size * 0.8, 0, TwoPi)
  ctx.arc(x + size * 1.8, y, size * 0.85, 0, TwoPi)
  ctx.arc(x + size * 0.9, y + size * 0.25, size * 0.9, 0, TwoPi)
  ctx.fill()
}

const paintBackground = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
  const scale = width / config.scene
  ctx.save()
  ctx.scale(scale, scale)
  const scene = config.scene
  const depth = height / scale
  const ground = depth * config.ground
  const sky = ctx.createLinearGradient(0, 0, 0, ground)
  sky.addColorStop(0, GardenSky.top)
  sky.addColorStop(0.7, GardenSky.middle)
  sky.addColorStop(1, GardenSky.bottom)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, scene, ground + 10)
  ctx.fillStyle = GardenSun.glow
  ctx.beginPath()
  ctx.arc(840, 140, 110, 0, TwoPi)
  ctx.fill()
  ctx.strokeStyle = GardenSun.ray
  ctx.lineWidth = 10
  ctx.lineCap = "round"
  for (let ray = 0; ray < 12; ray++) {
    const angle = (ray / 12) * TwoPi
    ctx.beginPath()
    ctx.moveTo(840 + Math.cos(angle) * 80, 140 + Math.sin(angle) * 80)
    ctx.lineTo(840 + Math.cos(angle) * 108, 140 + Math.sin(angle) * 108)
    ctx.stroke()
  }
  ctx.fillStyle = GardenSun.core
  ctx.beginPath()
  ctx.arc(840, 140, 64, 0, TwoPi)
  ctx.fill()
  ctx.fillStyle = GardenCloud
  cloud(ctx, 120, 150, 42)
  cloud(ctx, 440, 90, 32)
  cloud(ctx, 560, 250, 26)
  GardenHills.forEach((color, index) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, ground)
    for (let x = 0; x <= scene; x += 20) {
      ctx.lineTo(x, ground - 46 + index * 22 - Math.sin(x / (170 + index * 60) + index * 2) * (36 - index * 10))
    }
    ctx.lineTo(scene, ground)
    ctx.closePath()
    ctx.fill()
  })
  const soil = ctx.createLinearGradient(0, ground, 0, depth)
  soil.addColorStop(0, GardenSoil.top)
  soil.addColorStop(1, GardenSoil.bottom)
  ctx.fillStyle = soil
  ctx.beginPath()
  ctx.moveTo(0, ground)
  for (let x = 0; x <= scene; x += 25) {
    ctx.lineTo(x, ground + Math.sin(x / 60) * 4)
  }
  ctx.lineTo(scene, depth)
  ctx.lineTo(0, depth)
  ctx.closePath()
  ctx.fill()
  const random = seededRandom(31)
  ctx.fillStyle = GardenSoil.speck
  for (let speck = 0; speck < Math.round((140 * depth) / scene); speck++) {
    ctx.beginPath()
    ctx.ellipse(
      random() * scene,
      ground + 14 + random() * (depth - ground - 14),
      3 + random() * 5,
      2 + random() * 3,
      random() * Math.PI,
      0,
      TwoPi
    )
    ctx.fill()
  }
  ctx.fillStyle = GardenGrass[0]
  ctx.fillRect(0, ground - 4, scene, 9)
  ctx.restore()
}

const drawLeaf = (ctx: CanvasRenderingContext2D, leaf: Leaf, grow: number, fill: string) => {
  const length = leaf.size * grow
  if (length <= 0.5) {
    return
  }
  ctx.save()
  ctx.translate(leaf.at.x, leaf.at.y)
  ctx.rotate(leaf.angle)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(length * 0.45, -length * 0.42, length, 0)
  ctx.quadraticCurveTo(length * 0.45, length * 0.42, 0, 0)
  ctx.fill()
  ctx.strokeStyle = GardenLeaf.vein
  ctx.lineWidth = Math.max(1, length * 0.06)
  ctx.beginPath()
  ctx.moveTo(length * 0.1, 0)
  ctx.lineTo(length * 0.85, 0)
  ctx.stroke()
  ctx.restore()
}

const drawPetal = (ctx: CanvasRenderingContext2D, shape: Bloom["shape"], length: number, width: number) => {
  ctx.beginPath()
  if (shape === "star") {
    ctx.moveTo(-length / 2, 0)
    ctx.lineTo(0, -width / 2)
    ctx.lineTo(length / 2, 0)
    ctx.lineTo(0, width / 2)
    ctx.closePath()
  } else if (shape === "tulip") {
    ctx.moveTo(-length / 2, 0)
    ctx.quadraticCurveTo(0, -width, length / 2, 0)
    ctx.quadraticCurveTo(0, width, -length / 2, 0)
  } else {
    ctx.ellipse(0, 0, length / 2, width / 2, 0, 0, TwoPi)
  }
}

const drawBloom = (
  ctx: CanvasRenderingContext2D,
  bloom: Bloom,
  at: Point,
  radius: number,
  open: number,
  color: string
) => {
  if (radius <= 0.5) {
    return
  }
  const petals = petalLayout(bloom.shape, bloom.petals, radius, open, bloom.turn)
  const edge = shadeHex(color, -0.35)
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.lineWidth = Math.max(1.2, radius * 0.07)
  ctx.strokeStyle = edge
  for (const petal of petals) {
    ctx.save()
    ctx.rotate(petal.angle)
    ctx.translate(petal.distance, 0)
    ctx.fillStyle = petal.ring === 0 ? color : shadeHex(color, -0.12 * petal.ring)
    drawPetal(ctx, bloom.shape, petal.length * 2, petal.width * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  if (bloom.shape !== "tulip") {
    ctx.fillStyle = FlowerCenters[bloom.shape]
    ctx.beginPath()
    ctx.arc(0, 0, radius * (bloom.shape === "rose" ? 0.14 : 0.24), 0, TwoPi)
    ctx.fill()
    ctx.strokeStyle = bloom.shape === "poppy" ? GardenInk : shadeHex(FlowerCenters[bloom.shape], -0.25)
    ctx.stroke()
  }
  ctx.restore()
}

const drawShoot = (ctx: CanvasRenderingContext2D, shoot: Shoot, share: number, factor: number) => {
  const base = shoot.points[0]
  if (!base || share <= 0) {
    return
  }
  const points =
    shoot.stretch && factor !== 1 ? shoot.points.map((point) => growAround(point, base, factor)) : shoot.points
  const grown = partialPath(points, share)
  if (grown.length < 2) {
    return
  }
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  polyline(ctx, grown)
  ctx.strokeStyle = GardenStem.edge
  ctx.lineWidth = shoot.width + 3
  ctx.stroke()
  polyline(ctx, grown)
  ctx.strokeStyle = GardenStem.fill
  ctx.lineWidth = shoot.width
  ctx.stroke()
}

const drawLadybug = (ctx: CanvasRenderingContext2D, at: Point, size: number, heading: number) => {
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.rotate(heading)
  ctx.fillStyle = LadybugColors.head
  ctx.beginPath()
  ctx.arc(size * 0.85, 0, size * 0.45, 0, TwoPi)
  ctx.fill()
  ctx.fillStyle = LadybugColors.shell
  ctx.strokeStyle = LadybugColors.spots
  ctx.lineWidth = size * 0.12
  ctx.beginPath()
  ctx.ellipse(0, 0, size, size * 0.85, 0, 0, TwoPi)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(size * 0.9, 0)
  ctx.lineTo(-size, 0)
  ctx.stroke()
  ctx.fillStyle = LadybugColors.spots
  for (const [x, y] of [
    [0.35, 0.4],
    [0.35, -0.4],
    [-0.35, 0.35],
    [-0.35, -0.35]
  ] as const) {
    ctx.beginPath()
    ctx.arc(x * size, y * size, size * 0.18, 0, TwoPi)
    ctx.fill()
  }
  ctx.restore()
}

const drawButterfly = (ctx: CanvasRenderingContext2D, at: Point, size: number, flap: number, color: string) => {
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.strokeStyle = GardenInk
  ctx.lineWidth = size * 0.08
  ctx.fillStyle = color
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side * (0.25 + 0.75 * flap), 1)
    ctx.beginPath()
    ctx.ellipse(size * 0.55, -size * 0.35, size * 0.55, size * 0.45, 0.4, 0, TwoPi)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(size * 0.42, size * 0.35, size * 0.38, size * 0.32, -0.4, 0, TwoPi)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.fillStyle = GardenInk
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 0.12, size * 0.6, 0, 0, TwoPi)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.55)
  ctx.quadraticCurveTo(-size * 0.2, -size * 0.95, -size * 0.35, -size)
  ctx.moveTo(0, -size * 0.55)
  ctx.quadraticCurveTo(size * 0.2, -size * 0.95, size * 0.35, -size)
  ctx.stroke()
  ctx.restore()
}

const drawBee = (ctx: CanvasRenderingContext2D, at: Point, size: number, flap: number) => {
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.fillStyle = BeeColors.wing
  ctx.strokeStyle = GardenInk
  ctx.lineWidth = size * 0.1
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(
      side * size * 0.3,
      -size * (0.55 + flap * 0.15),
      size * 0.35,
      size * 0.5 * (0.6 + flap * 0.4),
      side * 0.5,
      0,
      TwoPi
    )
    ctx.fill()
    ctx.stroke()
  }
  ctx.fillStyle = BeeColors.body
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 0.8, size * 0.55, 0, 0, TwoPi)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = BeeColors.stripe
  ctx.lineWidth = size * 0.18
  for (const x of [-0.25, 0.15]) {
    ctx.beginPath()
    ctx.moveTo(x * size, -size * 0.5)
    ctx.lineTo(x * size, size * 0.5)
    ctx.stroke()
  }
  ctx.fillStyle = GardenInk
  ctx.beginPath()
  ctx.arc(size * 0.55, -size * 0.1, size * 0.09, 0, TwoPi)
  ctx.fill()
  ctx.restore()
}

export class GardenBoard implements PaintToy {
  readonly #width: number
  readonly #height: number
  readonly #depth: number
  readonly #scale: number
  readonly #host: HTMLElement
  readonly #canvas: HTMLCanvasElement
  readonly #ctx: CanvasRenderingContext2D
  readonly #background: HTMLCanvasElement
  readonly #cache: HTMLCanvasElement
  readonly #cacheCtx: CanvasRenderingContext2D
  readonly #onChange: ToyOptions<GardenSettings>["onChange"]
  readonly #listeners = new AbortController()
  readonly #still = reducedMotion()
  readonly #random = seededRandom(Date.now() % 100_000)
  #settings: GardenSettings
  #items: Array<Item> = []
  #stroke: Array<Point> | null = null
  #pointer: number | null = null
  #cacheValid = false
  #frame: number | null = null
  #lastFrame = 0

  static make(options: ToyOptions<GardenSettings>): Effect.Effect<GardenBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const canvas = makeCanvas(options.width, options.height)
      canvas.className = "absolute inset-0 size-full"
      const ctx = yield* context2d(canvas)
      const background = makeCanvas(options.width, options.height)
      paintBackground(yield* context2d(background), options.width, options.height)
      const cache = makeCanvas(options.width, options.height)
      const cacheCtx = yield* context2d(cache)
      return new GardenBoard(options, { canvas, ctx, background, cache, cacheCtx })
    })
  }

  private constructor(options: ToyOptions<GardenSettings>, surfaces: GardenSurfaces) {
    this.#width = options.width
    this.#height = options.height
    this.#scale = options.width / config.scene
    this.#depth = options.height / this.#scale
    this.#host = options.host
    this.#settings = options.settings
    this.#onChange = options.onChange
    this.#canvas = surfaces.canvas
    this.#ctx = surfaces.ctx
    this.#background = surfaces.background
    this.#cache = surfaces.cache
    this.#cacheCtx = surfaces.cacheCtx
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
    if (settings._tag === "Garden") {
      this.#settings = settings
    }
  }

  undo(): void {
    if (this.#items.pop() === undefined) {
      return
    }
    this.#retarget()
    this.#invalidate()
    this.#report()
  }

  clear(): void {
    this.#items = []
    this.#invalidate()
    this.#report()
  }

  compose(): Effect.Effect<HTMLCanvasElement, CanvasContextUnavailable> {
    const canvas = makeCanvas(this.#width, this.#height)
    return context2d(canvas).pipe(
      Effect.map((ctx) => {
        ctx.drawImage(this.#background, 0, 0)
        ctx.save()
        ctx.scale(this.#scale, this.#scale)
        for (const item of this.#items) {
          if (item._tag === "Plant") {
            this.#drawPlant(ctx, item, Number.POSITIVE_INFINITY, true)
          }
        }
        this.#drawSurprises(ctx, 1.3, true)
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
    this.#onChange({ undoable: this.#items.length, strokes: this.#items.length, ready: false })
  }

  #toScene(event: PointerEvent, rect: DOMRect = this.#host.getBoundingClientRect()): Point {
    return {
      x: ((event.clientX - rect.left) / rect.width) * config.scene,
      y: ((event.clientY - rect.top) / rect.height) * this.#depth
    }
  }

  #down(event: PointerEvent): void {
    if (this.#pointer !== null || event.button > 0) {
      return
    }
    event.preventDefault()
    this.#host.setPointerCapture(event.pointerId)
    this.#pointer = event.pointerId
    this.#stroke = [this.#toScene(event)]
    this.#schedule()
  }

  #move(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer || this.#stroke === null) {
      return
    }
    event.preventDefault()
    const coalesced = event.getCoalescedEvents?.() ?? []
    const rect = this.#host.getBoundingClientRect()
    for (const sample of coalesced.length > 0 ? coalesced : [event]) {
      const point = this.#toScene(sample, rect)
      const last = this.#stroke.at(-1)
      if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= 4) {
        this.#stroke.push(point)
      }
    }
    this.#schedule()
  }

  #up(event: PointerEvent): void {
    if (event.pointerId !== this.#pointer) {
      return
    }
    this.#pointer = null
    const stroke = this.#stroke
    this.#stroke = null
    if (stroke !== null && stroke.length > 0) {
      this.#plant(stroke, performance.now())
    }
    this.#schedule()
  }

  #plant(stroke: ReadonlyArray<Point>, now: number): void {
    const tool = this.#settings.tool
    const seed = Math.floor(this.#random() * 1_000_000)
    if (tool === "rain" || tool === "sunshine") {
      this.#items.push({ _tag: tool === "rain" ? "Rain" : "Sun", stroke, born: now })
    } else {
      const plan =
        tool === "seeds"
          ? seedPlan(stroke, seed, 1)
          : tool === "vine"
            ? vinePlan(stroke, seed, 1)
            : tool === "grass"
              ? grassPlan(stroke, seed, 1, config.maxBlades, config.grassFlowerEvery)
              : mergePlans(
                  spreadAlong(stroke, 90, config.maxStamps).map((point, index) =>
                    stampPlan(point, this.#settings.shape, seed + index, 1)
                  )
                )
      const plants = this.#items.filter((item) => item._tag === "Plant")
      const surprises = plants.filter((item) => item.surprise !== null).length
      const surprise =
        surprises < config.maxSurprises
          ? surpriseFor(
              plants.length + 1,
              config.surpriseEvery,
              plan.blooms.map((bloom) => bloom.at),
              seed
            )
          : null
      this.#items.push({
        _tag: "Plant",
        tool,
        plan,
        color: this.#settings.ink,
        born: now,
        surprise,
        boost: 0,
        open: 0,
        boostTarget: 0,
        openTarget: 0
      })
    }
    this.#retarget()
    this.#invalidate()
    this.#report()
  }

  #retarget(): void {
    this.#items.forEach((item, index) => {
      if (item._tag !== "Plant") {
        return
      }
      const later = this.#items.slice(index + 1)
      const strokesOf = (tag: "Rain" | "Sun") => later.flatMap((other) => (other._tag === tag ? [other.stroke] : []))
      const anchors = [...item.plan.anchors, ...item.plan.blooms.map((bloom) => bloom.at)]
      item.boostTarget = boostFor(anchors, strokesOf("Rain"), config.rain)
      item.openTarget = boostFor(anchors, strokesOf("Sun"), config.sun)
      if (this.#still) {
        item.boost = item.boostTarget
        item.open = item.openTarget
      }
    })
  }

  #invalidate(): void {
    this.#cacheValid = false
    this.#schedule()
  }

  #schedule(): void {
    if (this.#frame !== null) {
      return
    }
    this.#lastFrame = performance.now()
    this.#frame = requestAnimationFrame((now) => this.#tick(now))
  }

  #growing(now: number): boolean {
    return this.#items.some(
      (item) =>
        item._tag === "Plant" &&
        (now - item.born < config.growMs ||
          Math.abs(item.boost - item.boostTarget) > 0.002 ||
          Math.abs(item.open - item.openTarget) > 0.002)
    )
  }

  #tick(now: number): void {
    this.#frame = null
    const seconds = clamp((now - this.#lastFrame) / 1000, 0, 0.05)
    this.#lastFrame = now
    const ease = 1 - Math.exp(-config.boostRate * seconds)
    for (const item of this.#items) {
      if (item._tag === "Plant") {
        item.boost += (item.boostTarget - item.boost) * ease
        item.open += (item.openTarget - item.open) * ease
      }
    }
    const growing = !this.#still && this.#growing(now)
    const effects = this.#items.some((item) => item._tag !== "Plant" && now - item.born < config.effectMs)
    const surprises = !this.#still && this.#items.some((item) => item._tag === "Plant" && item.surprise !== null)
    this.#draw(now, growing)
    if (growing || effects || surprises || this.#stroke !== null) {
      this.#schedule()
    }
  }

  #drawPlant(ctx: CanvasRenderingContext2D, plant: Plant, now: number, settled: boolean): void {
    const progress = settled || this.#still ? 1 : clamp((now - plant.born) / config.growMs, 0, 1)
    const boost = settled ? plant.boostTarget : plant.boost
    const open = settled ? plant.openTarget : plant.open
    const factor = 1 + boost * 0.6
    const plan = plant.plan
    for (const blade of plan.blades) {
      const grow = easeOutBack(stage(progress, blade.start, blade.start + 0.35)) * factor
      if (grow <= 0) {
        continue
      }
      const tip = growAround(blade.tip, blade.base, grow)
      const bend = growAround(blade.bend, blade.base, grow)
      ctx.fillStyle = GardenGrass[blade.shade] ?? GardenGrass[0]
      ctx.beginPath()
      ctx.moveTo(blade.base.x - blade.width / 2, blade.base.y)
      ctx.quadraticCurveTo(bend.x - blade.width * 0.3, bend.y, tip.x, tip.y)
      ctx.quadraticCurveTo(bend.x + blade.width * 0.3, bend.y, blade.base.x + blade.width / 2, blade.base.y)
      ctx.closePath()
      ctx.fill()
    }
    for (const shoot of plan.shoots) {
      drawShoot(ctx, shoot, stage(progress, shoot.start, shoot.end), factor)
    }
    const leafColor = plant.tool === "vine" ? GardenLeaf.vine : GardenLeaf.fill
    for (const leaf of plan.leaves) {
      drawLeaf(ctx, leaf, easeOutBack(stage(progress, leaf.start, leaf.start + 0.25)) * (1 + boost * 0.3), leafColor)
    }
    const stretchy = plant.tool !== "vine" && plant.tool !== "grass"
    for (const bloom of plan.blooms) {
      const grow = easeOutBack(stage(progress, bloom.start, Math.min(1, bloom.start + 0.35)))
      const at = stretchy
        ? growAround(bloom.at, bloom.base, factor)
        : plant.tool === "grass"
          ? growAround(bloom.at, bloom.base, factor)
          : bloom.at
      drawBloom(ctx, bloom, at, bloom.size * grow * (1 + boost * 0.35) * (1 + open * 0.2), open, plant.color)
    }
  }

  #drawSurprises(ctx: CanvasRenderingContext2D, seconds: number, settled: boolean): void {
    for (const item of this.#items) {
      if (item._tag !== "Plant" || item.surprise === null) {
        continue
      }
      const surprise = item.surprise
      const appear =
        settled || this.#still ? 1 : easeOutBack(clamp((seconds * 1000 - item.born - config.growMs) / 500, 0, 1))
      if (appear <= 0) {
        continue
      }
      const time = this.#still ? 0 : seconds
      if (surprise.kind === "ladybug") {
        const at = { x: surprise.home.x + Math.sin(time * 0.6 + surprise.seed) * 10, y: surprise.home.y + 26 }
        drawLadybug(ctx, at, 11 * appear, -Math.PI / 2 + Math.cos(time * 0.6 + surprise.seed) * 0.6)
      } else if (surprise.kind === "butterfly") {
        const at = flutter(surprise.home, time, surprise.seed, config.flutterReach)
        const flap = this.#still ? 1 : Math.abs(Math.sin(time * 7 + surprise.seed))
        drawButterfly(
          ctx,
          at,
          22 * appear,
          flap,
          ButterflyWings[surprise.seed % ButterflyWings.length] ?? ButterflyWings[0]
        )
      } else {
        const at = flutter(surprise.home, time * 1.8, surprise.seed, config.flutterReach * 0.6)
        const flap = this.#still ? 1 : Math.abs(Math.sin(time * 30))
        drawBee(ctx, at, 14 * appear, flap)
      }
    }
  }

  #drawEffects(ctx: CanvasRenderingContext2D, now: number): void {
    for (const item of this.#items) {
      if (item._tag === "Plant") {
        continue
      }
      const age = (now - item.born) / config.effectMs
      if (age >= 1 || this.#still) {
        continue
      }
      ctx.globalAlpha = 1 - age
      if (item._tag === "Rain") {
        this.#rainDrops(ctx, resample(item.stroke, 30), now, item.born)
      } else {
        this.#sparkles(ctx, resample(item.stroke, 36), now)
      }
      ctx.globalAlpha = 1
    }
    const stroke = this.#stroke
    if (stroke === null) {
      return
    }
    const tool = this.#settings.tool
    const last = stroke.at(-1)
    if (!last) {
      return
    }
    if (tool === "rain") {
      this.#rainDrops(ctx, resample(stroke, 30), now, 0)
      ctx.fillStyle = GardenRain.shade
      cloud(ctx, last.x - 42, last.y - 56, 30)
      ctx.fillStyle = GardenRain.cloud
      cloud(ctx, last.x - 44, last.y - 60, 28)
    } else if (tool === "sunshine") {
      this.#sparkles(ctx, resample(stroke, 36), now)
      ctx.fillStyle = GardenSunshine.glow
      ctx.beginPath()
      ctx.arc(last.x, last.y, 54, 0, TwoPi)
      ctx.fill()
      ctx.fillStyle = GardenSun.core
      ctx.beginPath()
      ctx.arc(last.x, last.y, 26, 0, TwoPi)
      ctx.fill()
    } else {
      ctx.lineCap = "round"
      ctx.setLineDash(tool === "seeds" ? [2, 16] : tool === "flower" ? [2, 26] : [10, 10])
      ctx.lineWidth = tool === "seeds" ? 10 : 7
      ctx.strokeStyle = tool === "seeds" ? GardenSoil.top : tool === "flower" ? this.#settings.ink : GardenStem.fill
      polyline(ctx, stroke)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  #rainDrops(ctx: CanvasRenderingContext2D, points: ReadonlyArray<Point>, now: number, born: number): void {
    ctx.strokeStyle = GardenRain.drop
    ctx.lineWidth = 5
    ctx.lineCap = "round"
    points.forEach((point, index) => {
      for (let lane = 0; lane < 3; lane++) {
        const fall = ((now - born) / 9 + index * 37 + lane * 23) % 70
        const x = point.x + (lane - 1) * 14
        const y = point.y - 40 + fall
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - 2, y + 12)
        ctx.stroke()
      }
    })
  }

  #sparkles(ctx: CanvasRenderingContext2D, points: ReadonlyArray<Point>, now: number): void {
    ctx.strokeStyle = GardenSunshine.ray
    ctx.lineWidth = 5
    ctx.lineCap = "round"
    points.forEach((point, index) => {
      const turn = now / 600 + index
      const reach = 16 + Math.sin(now / 150 + index) * 5
      for (let ray = 0; ray < 4; ray++) {
        const angle = turn + (ray / 4) * TwoPi
        ctx.beginPath()
        ctx.moveTo(point.x + Math.cos(angle) * 6, point.y + Math.sin(angle) * 6)
        ctx.lineTo(point.x + Math.cos(angle) * reach, point.y + Math.sin(angle) * reach)
        ctx.stroke()
      }
    })
  }

  #draw(now: number, growing: boolean): void {
    const ctx = this.#ctx
    if (growing || !this.#cacheValid) {
      const cache = this.#cacheCtx
      cache.clearRect(0, 0, this.#width, this.#height)
      cache.drawImage(this.#background, 0, 0)
      cache.save()
      cache.scale(this.#scale, this.#scale)
      for (const item of this.#items) {
        if (item._tag === "Plant") {
          this.#drawPlant(cache, item, now, false)
        }
      }
      cache.restore()
      this.#cacheValid = !growing
    }
    ctx.drawImage(this.#cache, 0, 0)
    ctx.save()
    ctx.scale(this.#scale, this.#scale)
    this.#drawSurprises(ctx, now / 1000, false)
    this.#drawEffects(ctx, now)
    ctx.restore()
  }
}
