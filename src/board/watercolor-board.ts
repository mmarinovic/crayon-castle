import { Effect } from "effect"
import { AppConfig } from "../config.ts"
import { WatercolorPaper } from "../constants/watercolor.ts"
import type { CanvasContextUnavailable } from "../domain/errors.ts"
import type { Point } from "../engine/geometry.ts"
import {
  copyField,
  dab,
  emptyField,
  fieldBytes,
  fieldPixels,
  fieldSize,
  isWet,
  makeField,
  pigmentOf,
  restoreField,
  stepField
} from "../engine/watercolor.ts"
import type { WetField } from "../engine/watercolor.ts"
import type { ToyOptions, ToySettings, WatercolorSettings } from "../services/paint-toys.ts"
import { context2d } from "./canvas-context.ts"
import { makeCanvas, PaperToy, paperSurfaces } from "./paper-toy.ts"
import type { PaperSurfaces } from "./paper-toy.ts"

const config = AppConfig.watercolor
const tint = { ...WatercolorPaper.wet, alpha: WatercolorPaper.wetAlpha, granulation: config.granulation }
const paperTone = { sheet: WatercolorPaper.clear, grain: WatercolorPaper.tooth, shade: WatercolorPaper.speck }

interface Wash {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly image: ImageData
}

export class WatercolorBoard extends PaperToy<WatercolorSettings, WetField> {
  readonly #field: WetField
  readonly #wash: Wash
  readonly #cell: number
  #last: Point | null = null
  #charge = 1
  #ticked: number | null = null

  static make(options: ToyOptions<WatercolorSettings>): Effect.Effect<WatercolorBoard, CanvasContextUnavailable> {
    return Effect.gen(function* () {
      const surfaces = yield* paperSurfaces(options.width, options.height)
      const { cols, rows } = fieldSize(options.width, options.height, config.cells)
      const canvas = makeCanvas(cols, rows)
      const ctx = yield* context2d(canvas)
      const wash = { canvas, ctx, image: ctx.createImageData(cols, rows) }
      return new WatercolorBoard(options, surfaces, makeField(cols, rows, options.settings.seed), wash)
    })
  }

  private constructor(options: ToyOptions<WatercolorSettings>, surfaces: PaperSurfaces, field: WetField, wash: Wash) {
    super(options, surfaces, paperTone, options.settings.seed, config.undoLimit)
    this.#field = field
    this.#wash = wash
    this.#cell = options.width / field.cols
    this.#render()
    this.start()
  }

  configure(settings: ToySettings): void {
    if (settings._tag === "Watercolor") {
      this.adopt(settings)
    }
  }

  protected capture(): WetField {
    return copyField(this.#field)
  }

  protected restore(snap: WetField): void {
    restoreField(this.#field, snap)
    this.#render()
  }

  protected override snapBytes(): number {
    return fieldBytes(this.#field)
  }

  protected override wipe(): void {
    emptyField(this.#field)
    this.#render()
  }

  protected override drawArt(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(this.#wash.canvas, 0, 0, this.width, this.height)
    ctx.drawImage(this.paper, 0, 0)
    ctx.restore()
  }

  #toCells(point: Point): Point {
    return { x: point.x / this.#cell - 0.5, y: point.y / this.#cell - 0.5 }
  }

  #radius(): number {
    return (config.brush[this.settings.brush] * this.unit) / this.#cell
  }

  #touch(point: Point, fresh: boolean): void {
    const at = this.#toCells(point)
    const wobble = 1 + (this.random() - 0.5) * config.wobble
    const radius = this.#radius() * wobble
    const field = this.#field
    const max = config.maxDensity
    const brush = this.settings.brush
    const pigment = pigmentOf(this.settings.ink, config.strength)
    if (brush === "water") {
      dab(field, at, radius, 1, null, 0, max, config.waterDab)
    } else if (brush === "paint") {
      const load = (fresh ? config.pressLoad : config.strokeLoad) * this.#charge * (0.75 + this.random() * 0.5)
      dab(field, at, radius, config.paintWater, pigment, load, max, config.paintDab)
    } else {
      dab(field, at, radius, 1, null, 0, max, config.dropDab)
      dab(field, at, radius * 0.55, 1, pigment, config.dropLoad, max, config.paintDab)
    }
  }

  #spacing(): number {
    return this.settings.brush === "drop" ? this.#radius() * this.#cell * 1.1 : this.#radius() * this.#cell * 0.3
  }

  protected press(point: Point): void {
    this.remember()
    this.strokes++
    this.report()
    this.#charge = 1
    this.#touch(point, true)
    this.#last = point
    this.#render()
  }

  protected drag(point: Point): void {
    const last = this.#last
    if (last === null) {
      return
    }
    const spacing = Math.max(1, this.#spacing())
    const length = Math.hypot(point.x - last.x, point.y - last.y)
    const steps = Math.floor(length / spacing)
    for (let step = 1; step <= steps; step++) {
      const share = (step * spacing) / length
      const spot = { x: last.x + (point.x - last.x) * share, y: last.y + (point.y - last.y) * share }
      this.#charge = Math.max(config.fadeFloor, this.#charge - spacing / (config.fadeLength * this.unit))
      this.#touch(spot, false)
      this.#last = spot
    }
  }

  protected release(): void {
    this.#last = null
  }

  protected override animate(now: number): boolean {
    if (!isWet(this.#field)) {
      this.#ticked = null
      return false
    }
    const seconds = this.#ticked === null ? 1 / 60 : Math.min(0.05, (now - this.#ticked) / 1000)
    this.#ticked = now
    const part = seconds / config.substeps
    let wet = true
    for (let step = 0; step < config.substeps; step++) {
      wet = stepField(this.#field, part, config)
    }
    this.#render()
    if (!wet) {
      this.#ticked = null
    }
    return wet
  }

  #render(): void {
    fieldPixels(this.#field, this.#wash.image.data, tint)
    this.#wash.ctx.putImageData(this.#wash.image, 0, 0)
  }
}
