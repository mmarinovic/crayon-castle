import type { Point } from "../../domain/coloring.ts"
import { restoreSnapshot, snapshotOf } from "../layers.ts"
import type { Snapshot } from "../layers.ts"
import type { ColoringTool, ToolContext } from "./tool.ts"

export class BrushTool implements ColoringTool {
  readonly #ctx: ToolContext
  #last: Point | null = null
  #before: Snapshot | null = null

  constructor(ctx: ToolContext) {
    this.#ctx = ctx
  }

  press(at: Point): void {
    const { paint, stickers } = this.#ctx.layers
    this.#before = this.#erasing() ? snapshotOf(paint, stickers) : snapshotOf(paint)
    this.#last = at
    this.#paint(at, at)
  }

  drag(at: Point): void {
    if (!this.#last) {
      return
    }
    this.#paint(this.#last, at)
    this.#last = at
  }

  release(): void {
    if (this.#before && this.#last) {
      this.#ctx.history.push(this.#before)
      this.#ctx.onChange("stroke", this.#last)
    }
    this.#last = null
    this.#before = null
  }

  cancel(): void {
    if (this.#before) {
      restoreSnapshot(this.#before)
    }
    this.#last = null
    this.#before = null
  }

  #erasing(): boolean {
    return this.#ctx.paint().kind === "erase"
  }

  #paint(from: Point, to: Point): void {
    const paint = this.#ctx.paint()
    const size = this.#ctx.brushSize()
    this.#ctx.layers.paint.stroke(from, to, paint, size)
    if (paint.kind === "erase") {
      this.#ctx.layers.stickers.stroke(from, to, paint, size)
    }
  }
}
