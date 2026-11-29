import { AppConfig } from "../../config.ts"
import type { Point } from "../../domain/coloring.ts"
import { regionAt } from "../../engine/flood-fill.ts"
import { snapshotOf } from "../layers.ts"
import type { ColoringTool, ToolContext } from "./tool.ts"

const TAP_SLOP = AppConfig.tapSlop

export class FillTool implements ColoringTool {
  readonly #ctx: ToolContext
  #pressAt: Point | null = null
  #moved = false

  constructor(ctx: ToolContext) {
    this.#ctx = ctx
  }

  press(at: Point): void {
    this.#pressAt = at
    this.#moved = false
  }

  drag(at: Point): void {
    const p = this.#pressAt
    if (p && Math.hypot(at.x - p.x, at.y - p.y) > TAP_SLOP * this.#ctx.scale) {
      this.#moved = true
    }
  }

  release(): void {
    const at = this.#pressAt
    this.#pressAt = null
    if (!at || this.#moved) {
      return
    }
    const layer = this.#ctx.lineLayer()
    if (!layer) {
      return
    }
    const mask = regionAt(layer, at.x, at.y, {
      snapRadius: Math.round(AppConfig.fill.snapRadius * this.#ctx.scale),
      tuck: Math.round(AppConfig.fill.tuck * this.#ctx.scale)
    })
    if (!mask) {
      return
    }
    const surface = this.#ctx.layers.paint
    const before = snapshotOf(surface)
    if (surface.fillMask(mask, this.#ctx.paint())) {
      this.#ctx.history.push(before)
      this.#ctx.onChange("fill", at)
    }
  }

  cancel(): void {
    this.#pressAt = null
  }
}
